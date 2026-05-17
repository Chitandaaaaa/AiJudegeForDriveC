import { ipcMain, BrowserWindow, shell, clipboard } from 'electron'
import { IPC, DirMetadata, AnalysisResult } from '../shared/types'
import { scanner } from './scanner'
import { AIClient } from './ai-client'
import { cache } from './cache'
import { settings } from './settings'

let aiClient: AIClient | null = null
let mainWindow: BrowserWindow | null = null

function getAIClient(): AIClient {
  if (!aiClient) {
    const s = settings.get()
    aiClient = new AIClient(s.endpoint, settings.getApiKey(), s.model)
  }
  return aiClient
}

function resetAIClient(): void {
  aiClient = null
}

export function registerIpcHandlers(win: BrowserWindow): void {
  mainWindow = win

  // === 扫描 ===
  ipcMain.handle(IPC.SCAN_START, async () => {
    scanner.cancel()
    setImmediate(() => scanner.scanAll(win))
  })

  ipcMain.handle(IPC.SCAN_SINGLE, async (_e, { path }: { path: string }) => {
    return scanner.scanSingle(path)
  })

  // === 分析 ===
  ipcMain.handle(IPC.ANALYZE_SINGLE, async (_e, { path, force }: { path: string; force: boolean }) => {
    if (!force) {
      const cached = await cache.get(path)
      if (cached) {
        const status = cache.isValid(cached, cached.folder_size)
        if (status === 'valid') {
          return {
            path,
            verdict: cached.verdict,
            confidence: cached.confidence,
            description: cached.description,
            reasoning: cached.reasoning,
            risks: cached.risks,
            analyzedAt: cached.analyzed_at,
            fromCache: true,
            expired: false,
          }
        }
      }
    }

    const entry = await scanner.scanSingle(path)
    const client = getAIClient()
    const result = await client.analyze(entry.metadata)
    cache.set(path, result, entry.metadata.size ?? 0)
    return { ...result, path }
  })

  ipcMain.handle(IPC.ANALYZE_ALL + ':batch', async (_e, args: { paths: string[] }) => {
    const toAnalyze: DirMetadata[] = []
    for (const p of args.paths) {
      const entry = await scanner.scanSingle(p)
      const cached = await cache.get(p)
      const currentSize = entry.metadata.size ?? 0
      if (cached && cache.isValid(cached, currentSize) === 'valid') continue
      toAnalyze.push(entry.metadata)
    }
    const client = getAIClient()
    await client.analyzeBatch(toAnalyze, win)
  })

  ipcMain.handle(IPC.ANALYZE_CANCEL, () => {
    getAIClient().cancel()
    scanner.cancel()
  })

  // === 详情 ===
  ipcMain.handle(IPC.DETAIL_GET, async (_e, { path }: { path: string }) => {
    return scanner.scanSingle(path)
  })

  // === 缓存 ===
  ipcMain.handle(IPC.CACHE_CLEAR, () => {
    const count = cache.clear()
    return { deletedCount: count }
  })

  ipcMain.handle(IPC.CACHE_STATS, () => {
    return cache.stats()
  })

  // === 设置 ===
  ipcMain.handle(IPC.SETTINGS_GET, () => {
    return settings.get()
  })

  ipcMain.handle(IPC.SETTINGS_SAVE, (_e, s) => {
    settings.save(s)
    if (typeof s.cacheDays === 'number') cache.setCacheDays(s.cacheDays)
    resetAIClient()
    return { success: true }
  })

  ipcMain.handle(IPC.SETTINGS_TEST_CONNECTION, async (_e, { endpoint, apiKey, model }) => {
    const client = new AIClient(endpoint, apiKey, model)
    return client.testConnection(endpoint, apiKey, model)
  })

  ipcMain.handle(IPC.SETTINGS_GET_API_KEY, () => {
    return settings.getApiKey()
  })

  // === 系统 ===
  ipcMain.handle(IPC.SHELL_OPEN_EXPLORER, (_e, { path: p }: { path: string }) => {
    if (!p.startsWith('C:\\')) return
    shell.openPath(p)
  })

  ipcMain.handle(IPC.CLIPBOARD_COPY, (_e, { text }: { text: string }) => {
    clipboard.writeText(text)
  })

  // === 分析结果保存（由 renderer 在收到 result 事件后调用） ===
  ipcMain.handle(IPC.CACHE_SET, (_e, { path, result, size }: { path: string; result: AnalysisResult; size: number }) => {
    cache.set(path, result, size)
  })
}
