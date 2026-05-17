// === 判定等级 ===
export type Verdict = 'safe' | 'caution' | 'danger' | 'unknown'

// === 扫描区域 ===
export type ScanArea = 'root' | 'user' | 'appdata-local' | 'appdata-roaming'

// === 缓存状态 ===
export type CacheStatus = 'none' | 'valid' | 'expired' | 'invalid'

// === 错误类型 ===
export type ErrorType = 'network' | 'auth' | 'rate_limit' | 'format' | 'timeout' | 'unknown'

// === 文件夹元数据 ===
export interface DirMetadata {
  path: string
  size: number | null       // null = 未计算 (WizTree 方案搁置)
  createdAt: string
  modifiedAt: string
  accessedAt: string
  childCount: number
  attributes: string
}

// === AI 分析结果 ===
export interface AnalysisResult {
  verdict: Verdict
  confidence: number
  description: string
  reasoning: string
  risks: string
  analyzedAt: number
  fromCache: boolean
  expired: boolean
  tokenUsed?: number
}

// === 目录条目（完整，渲染进程用） ===
export interface DirEntry {
  path: string
  area: ScanArea
  metadata: DirMetadata
  analyzable: boolean
  unanalyzableReason?: string
  analysis: AnalysisResult | null
  cacheStatus: CacheStatus
}

// === 区域配置 ===
export interface ScanAreaConfig {
  area: ScanArea
  label: string
  icon: string
  rootPath: string
}

// === 缓存统计 ===
export interface CacheStats {
  totalCached: number
  validCount: number
  expiredCount: number
}

// === 应用设置 ===
export interface AppSettings {
  endpoint: string
  apiKey: string
  model: string
  cacheDays: number
  showHidden: boolean
  showSystem: boolean
  autoScan: boolean
  theme: 'dark' | 'light' | 'system'
  apiConfigured: boolean
}

// === 测试连接结果 ===
export interface TestConnectionResult {
  success: boolean
  error?: string
}

// === IPC 通道名 ===
export const IPC = {
  // scan
  SCAN_START: 'scan:start',
  SCAN_SINGLE: 'scan:single',
  SCAN_PROGRESS: 'scan:progress',
  SCAN_DIRECTORY: 'scan:directory',
  SCAN_COMPLETE: 'scan:complete',
  // analyze
  ANALYZE_SINGLE: 'analyze:single',
  ANALYZE_ALL: 'analyze:all',
  ANALYZE_CANCEL: 'analyze:cancel',
  ANALYSIS_RESULT: 'analysis:result',
  ANALYSIS_BATCH_PROGRESS: 'analysis:batch-progress',
  ANALYSIS_BATCH_RESULTS: 'analysis:batch-results',
  ANALYSIS_BATCH_COMPLETE: 'analysis:batch-complete',
  ANALYSIS_ERROR: 'analysis:error',
  // detail
  DETAIL_GET: 'detail:get',
  OVERVIEW: 'overview',
  // cache
  CACHE_CLEAR: 'cache:clear',
  CACHE_SET: 'cache:set',
  CACHE_STATS: 'cache:stats',
  CACHE_RESTORED: 'cache:restored',
  // settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SAVE: 'settings:save',
  SETTINGS_TEST_CONNECTION: 'settings:test-connection',
  SETTINGS_GET_API_KEY: 'settings:get-api-key',
  // shell
  SHELL_OPEN_EXPLORER: 'shell:open-explorer',
  CLIPBOARD_COPY: 'clipboard:copy',
} as const

export type IpcChannel = typeof IPC[keyof typeof IPC]
