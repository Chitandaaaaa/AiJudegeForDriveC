import { AnalysisResult, DirMetadata, TestConnectionResult, IPC } from '../shared/types'
import { BrowserWindow } from 'electron'

interface BatchProgress {
  total: number
  completed: number
  batchIndex: number
  batchSize: number
}

const DEFAULT_BATCH_SIZE = 5
const TIMEOUT_MS = 30000

export class AIClient {
  private endpoint: string
  private apiKey: string
  private model: string
  private abortController: AbortController | null = null

  constructor(endpoint: string, apiKey: string, model: string) {
    this.endpoint = endpoint.replace(/\/+$/, '')
    this.apiKey = apiKey
    this.model = model
  }

  async analyze(metadata: DirMetadata): Promise<AnalysisResult> {
    const prompt = this.buildPrompt(metadata)
    const response = await this.callAPI(prompt)
    return {
      ...this.parseResponse(response),
      analyzedAt: Date.now(),
      fromCache: false,
      expired: false,
    }
  }

  async analyzeBatch(
    metadatas: DirMetadata[],
    win: BrowserWindow,
    batchSize: number = DEFAULT_BATCH_SIZE
  ): Promise<void> {
    this.abortController = new AbortController()
    const total = metadatas.length
    let completed = 0
    let batchIndex = 0
    let totalTokenUsed = 0

    for (let i = 0; i < total; i += batchSize) {
      if (this.abortController.signal.aborted) break

      const batch = metadatas.slice(i, i + batchSize)
      batchIndex++

      win.webContents.send(IPC.ANALYSIS_BATCH_PROGRESS, {
        total,
        completed,
        batchIndex,
        batchSize: batch.length,
      } as BatchProgress)

      const results = await Promise.allSettled(
        batch.map(meta => this.analyze(meta))
      )

      const batchResults: (AnalysisResult & { path: string })[] = []
      for (let j = 0; j < batch.length; j++) {
        const meta = batch[j]
        const result = results[j]
        if (result.status === 'fulfilled') {
          const r = result.value
          batchResults.push({ ...r, path: meta.path })
          totalTokenUsed += r.tokenUsed ?? 0
        } else {
          win.webContents.send(IPC.ANALYSIS_ERROR, {
            path: meta.path,
            error: result.reason?.message ?? '未知错误',
            type: 'unknown',
          })
        }
      }

      if (batchResults.length > 0) {
        win.webContents.send(IPC.ANALYSIS_BATCH_RESULTS, { results: batchResults })
      }

      completed += batch.length
    }

    win.webContents.send(IPC.ANALYSIS_BATCH_COMPLETE, {
      totalAnalyzed: completed,
      totalTokenUsed,
    })
  }

  cancel(): void {
    this.abortController?.abort()
  }

  async testConnection(endpoint: string, apiKey: string, model: string): Promise<TestConnectionResult> {
    try {
      const url = `${endpoint.replace(/\/+$/, '')}/v1/chat/completions`
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 5,
        }),
        signal: AbortSignal.timeout(10000),
      })
      if (res.ok) return { success: true }
      const body = await res.text()
      return { success: false, error: `${res.status} ${res.statusText}: ${body}` }
    } catch (e: unknown) {
      const err = e as Error
      return { success: false, error: err.message || '网络连接失败' }
    }
  }

  private buildPrompt(metadata: DirMetadata): { role: string; content: string }[] {
    return [
      {
        role: 'system',
        content: `你是 Windows 系统清理专家。你的任务是分析给定的文件夹，判断它是否可以安全删除。

规则：
1. 系统关键目录（Windows、Program Files、System32 等）绝对不能删除
2. 临时文件、缓存目录通常可以删除
3. 用户数据目录（Documents、Desktop 等）需要谨慎，可能有重要文件
4. 第三方软件目录需判断该软件是否仍在使用
5. 根据文件夹名称、路径、时间信息综合判断

你必须严格返回 JSON 格式：
{"verdict":"safe|caution|danger|unknown","confidence":0.0~1.0,"description":"该目录的用途和背景描述(不超过80字)","reasoning":"判定理由(不超过120字)","risks":"删除可能带来的风险,无风险则说明无风险(不超过80字)"}`,
      },
      {
        role: 'user',
        content: `请分析以下文件夹：

路径: ${metadata.path}
大小: ${metadata.size ? (metadata.size / 1024 / 1024 / 1024).toFixed(1) + ' GB' : '未知'}
创建时间: ${metadata.createdAt || '未知'}
最后修改: ${metadata.modifiedAt || '未知'}
最后访问: ${metadata.accessedAt || '未知'}
子项数量: ${metadata.childCount}
属性: ${metadata.attributes || '无特殊属性'}

请返回 JSON 判断结果。`,
      },
    ]
  }

  private async callAPI(messages: { role: string; content: string }[]): Promise<string> {
    const url = `${this.endpoint}/v1/chat/completions`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0.3,
        max_tokens: 500,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })

    if (!res.ok) {
      const body = await res.text()
      if (res.status === 401) throw new Error('API Key 无效 (401)')
      if (res.status === 429) throw new Error('请求过于频繁 (429)')
      throw new Error(`API 错误 (${res.status}): ${body}`)
    }

    const data = await res.json()
    return data.choices?.[0]?.message?.content ?? ''
  }

  private parseResponse(raw: string): Omit<AnalysisResult, 'analyzedAt' | 'fromCache' | 'expired'> {
    let json = raw.trim()
    const match = json.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/)
    if (match) json = match[1].trim()

    try {
      const parsed = JSON.parse(json)
      return {
        verdict: ['safe', 'caution', 'danger', 'unknown'].includes(parsed.verdict)
          ? parsed.verdict
          : 'unknown',
        confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0.5)),
        description: String(parsed.description || ''),
        reasoning: String(parsed.reasoning || ''),
        risks: String(parsed.risks || ''),
        tokenUsed: parsed.usage?.total_tokens,
      }
    } catch {
      return {
        verdict: 'unknown',
        confidence: 0,
        description: 'AI 响应格式异常，无法解析',
        reasoning: raw.slice(0, 200),
        risks: '无法评估',
      }
    }
  }
}
