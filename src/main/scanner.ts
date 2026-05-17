import fs from 'fs/promises'
import { execFile } from 'child_process'
import { BrowserWindow } from 'electron'
import { DirMetadata, ScanArea, DirEntry, Verdict } from '../shared/types'
import { SCAN_AREAS, isWhitelisted } from './paths'
import { cache } from './cache'
import { IPC } from '../shared/types'

const VERDICTS: Verdict[] = ['safe', 'caution', 'danger', 'unknown']
const parseVerdict = (v: string): Verdict => VERDICTS.includes(v as Verdict) ? (v as Verdict) : 'unknown'

export class Scanner {
  private abortController: AbortController | null = null

  async scanAll(win: BrowserWindow): Promise<void> {
    this.abortController = new AbortController()
    const signal = this.abortController.signal

    let completed = 0
    const totalAreas = SCAN_AREAS.length

    for (const areaCfg of SCAN_AREAS) {
      if (signal.aborted) break

      win.webContents.send(IPC.SCAN_PROGRESS, {
        current: completed,
        total: totalAreas,
        area: areaCfg.rootPath,
        phase: 'scanning',
      })

      try {
        const entries = await this.scanArea(areaCfg.rootPath, areaCfg.area, signal)
        for (const entry of entries) {
          if (signal.aborted) break
          win.webContents.send(IPC.SCAN_DIRECTORY, entry)
        }
      } catch {
        // 某些区域可能无权限访问，跳过
      }

      completed++
    }

    if (!signal.aborted) {
      win.webContents.send(IPC.SCAN_COMPLETE, { totalDirectories: completed, scanDuration: 0 })
    }
  }

  async scanSingle(path: string): Promise<DirEntry> {
    const metadata = await this.getMetadata(path)
    const analyzable = await this.isAnalyzable(path)
    const cached = await cache.get(path)
    const currentSize = metadata.size ?? 0

    let analysis = null
    let cacheStatus: 'none' | 'valid' | 'expired' | 'invalid' = 'none'

    if (cached) {
      const status = cache.isValid(cached, currentSize)
      cacheStatus = status
      if (status === 'valid' || status === 'expired') {
        analysis = {
          verdict: parseVerdict(cached.verdict),
          confidence: cached.confidence,
          description: cached.description,
          reasoning: cached.reasoning,
          risks: cached.risks,
          analyzedAt: cached.analyzed_at,
          fromCache: true,
          expired: status === 'expired',
        }
      }
    }

    return {
      path,
      area: this.detectArea(path),
      metadata,
      analyzable,
      unanalyzableReason: analyzable ? undefined : '访问被拒绝或系统保护目录',
      analysis,
      cacheStatus,
    }
  }

  cancel(): void {
    this.abortController?.abort()
  }

  private async scanArea(rootPath: string, area: ScanArea, signal: AbortSignal): Promise<DirEntry[]> {
    try {
      const names = await fs.readdir(rootPath, { withFileTypes: true })
      const dirs = names.filter(d => d.isDirectory())

      const entries: DirEntry[] = []
      for (const dir of dirs) {
        if (signal.aborted) break
        const fullPath = `${rootPath}\\${dir.name}`

        let analyzable = true
        let unanalyzableReason: string | undefined

        if (isWhitelisted(fullPath)) {
          analyzable = false
          unanalyzableReason = '系统关键目录'
        }

        try {
          await fs.access(fullPath, fs.constants.R_OK)
        } catch {
          analyzable = false
          unanalyzableReason = '访问被拒绝 (权限不足)'
        }

        const metadata = await this.getMetadata(fullPath)
        const cached = await cache.get(fullPath)
        const currentSize = metadata.size ?? 0

        let analysis = null
        let cacheStatus: 'none' | 'valid' | 'expired' | 'invalid' = 'none'

        if (cached) {
          const status = cache.isValid(cached, currentSize)
          cacheStatus = status
          if (status === 'valid' || status === 'expired') {
            analysis = {
              verdict: parseVerdict(cached.verdict),
              confidence: cached.confidence,
              description: cached.description,
              reasoning: cached.reasoning,
              risks: cached.risks,
              analyzedAt: cached.analyzed_at,
              fromCache: true,
              expired: status === 'expired',
            }
          }
        }

        entries.push({
          path: fullPath,
          area,
          metadata,
          analyzable,
          unanalyzableReason,
          analysis,
          cacheStatus,
        })
      }

      return entries
    } catch {
      return []
    }
  }

  private async getMetadata(path: string): Promise<DirMetadata> {
    try {
      const stat = await fs.stat(path)
      return {
        path,
        size: null, // WizTree 方案搁置
        createdAt: stat.birthtime.toISOString(),
        modifiedAt: stat.mtime.toISOString(),
        accessedAt: stat.atime.toISOString(),
        childCount: (await fs.readdir(path)).length,
        attributes: await this.getAttributes(path),
      }
    } catch {
      return {
        path,
        size: null,
        createdAt: '',
        modifiedAt: '',
        accessedAt: '',
        childCount: 0,
        attributes: 'Unknown',
      }
    }
  }

  private getAttributes(path: string): Promise<string> {
    return new Promise((resolve) => {
      execFile(
        'powershell',
        ['-NoProfile', '-Command', `(Get-Item -Force -LiteralPath '${path.replace(/'/g, "''")}').Attributes.ToString()`],
        { timeout: 5000 },
        (error, stdout) => {
          if (error) { resolve('Unknown'); return }
          resolve(stdout.trim() || 'Directory')
        }
      )
    })
  }

  private async isAnalyzable(fullPath: string): Promise<boolean> {
    if (isWhitelisted(fullPath)) return false
    try {
      await fs.access(fullPath, fs.constants.R_OK)
      return true
    } catch {
      return false
    }
  }

  private detectArea(path: string): ScanArea {
    for (const cfg of SCAN_AREAS) {
      if (path.toLowerCase().startsWith(cfg.rootPath.toLowerCase())) {
        return cfg.area
      }
    }
    return 'root'
  }
}

export const scanner = new Scanner()
