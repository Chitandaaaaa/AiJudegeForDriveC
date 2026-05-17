import type { DirEntry, AnalysisResult, AppSettings, CacheStats, TestConnectionResult } from '../shared/types'

const api = window.electronAPI

export const scanApi = {
  start: () => api.scanStart(),
  single: (path: string): Promise<DirEntry> => api.scanSingle(path),
}

export const analyzeApi = {
  single: (path: string, force = false): Promise<AnalysisResult & { path: string }> =>
    api.analyzeSingle(path, force),
  all: (paths: string[]) => api.analyzeAll(paths),
  cancel: () => api.cancelAnalysis(),
}

export const detailApi = {
  get: (path: string): Promise<DirEntry> => api.getDetail(path),
}

export const cacheApi = {
  clear: (): Promise<{ deletedCount: number }> => api.clearCache(),
  stats: (): Promise<CacheStats> => api.getCacheStats(),
  save: (path: string, result: AnalysisResult, size: number) => api.saveCacheEntry(path, result, size),
}

export const settingsApi = {
  get: (): Promise<AppSettings> => api.getSettings(),
  save: (settings: Partial<AppSettings>) => api.saveSettings(settings as Record<string, unknown>),
  testConnection: (endpoint: string, apiKey: string, model: string): Promise<TestConnectionResult> =>
    api.testConnection(endpoint, apiKey, model),
  getFullApiKey: (): Promise<string> => api.getApiKey(),
}

export const shellApi = {
  openExplorer: (path: string) => api.openExplorer(path),
  copyToClipboard: (text: string) => api.copyToClipboard(text),
}

export const onEvent = api.on.bind(api)
export const offEvent = api.off.bind(api)
