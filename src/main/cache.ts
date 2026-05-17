import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'
import { AnalysisResult, CacheStatus, CacheStats } from '../shared/types'

interface CacheRow {
  folder_path: string
  folder_size: number
  verdict: string
  confidence: number
  description: string
  reasoning: string
  risks: string
  analyzed_at: number
}

export class CacheManager {
  private db: Database.Database
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private getStmt: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private setStmt: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private deleteStmt: any
  private cacheDays: number

  constructor(cacheDays: number) {
    const dbPath = path.join(app.getPath('userData'), 'analysis-cache.db')
    this.db = new Database(dbPath)
    this.db.pragma('journal_mode = WAL')

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS analysis_cache (
        folder_path TEXT PRIMARY KEY,
        folder_size INTEGER NOT NULL DEFAULT 0,
        verdict TEXT NOT NULL,
        confidence REAL NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        reasoning TEXT NOT NULL DEFAULT '',
        risks TEXT NOT NULL DEFAULT '',
        analyzed_at INTEGER NOT NULL
      )
    `)

    this.getStmt = this.db.prepare('SELECT * FROM analysis_cache WHERE folder_path = ?')
    this.setStmt = this.db.prepare(`
      INSERT OR REPLACE INTO analysis_cache
        (folder_path, folder_size, verdict, confidence, description, reasoning, risks, analyzed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    this.deleteStmt = this.db.prepare('DELETE FROM analysis_cache WHERE folder_path = ?')
    this.cacheDays = cacheDays
  }

  setCacheDays(days: number): void {
    this.cacheDays = days
  }

  get(folderPath: string): CacheRow | null {
    const row = this.getStmt.get(folderPath) as CacheRow | undefined
    return row ?? null
  }

  set(folderPath: string, result: AnalysisResult, folderSize: number): void {
    this.setStmt.run(
      folderPath,
      folderSize,
      result.verdict,
      result.confidence,
      result.description,
      result.reasoning,
      result.risks,
      result.analyzedAt
    )
  }

  delete(paths: string[]): void {
    const del = this.db.transaction(() => {
      for (const p of paths) this.deleteStmt.run(p)
    })
    del()
  }

  clear(): number {
    const result = this.db.prepare('SELECT COUNT(*) as count FROM analysis_cache').get() as { count: number }
    this.db.exec('DELETE FROM analysis_cache')
    return result.count
  }

  stats(): CacheStats {
    const total = (this.db.prepare('SELECT COUNT(*) as c FROM analysis_cache').get() as { c: number }).c
    const expired = (this.db.prepare(
      `SELECT COUNT(*) as c FROM analysis_cache WHERE analyzed_at < ?`,
    ).get(Date.now() - this.cacheDays * 86400000) as { c: number }).c
    return {
      totalCached: total,
      validCount: total - expired,
      expiredCount: expired,
    }
  }

  isValid(entry: CacheRow, currentSize: number): CacheStatus {
    const ageMs = Date.now() - entry.analyzed_at
    const ageDays = ageMs / 86400000

    if (currentSize !== 0 && entry.folder_size !== currentSize) return 'invalid'
    if (ageDays > this.cacheDays) return 'expired'
    return 'valid'
  }
}

let instance: CacheManager | null = null

export function initCache(cacheDays: number): CacheManager {
  instance = new CacheManager(cacheDays)
  return instance
}

export function getCache(): CacheManager {
  if (!instance) throw new Error('Cache not initialized')
  return instance
}

// 便捷导出 — Proxy 延迟访问，确保在 initCache 之后调用
export const cache = new Proxy({} as CacheManager, {
  get(_, prop) { return (getCache() as never)[prop] },
})
