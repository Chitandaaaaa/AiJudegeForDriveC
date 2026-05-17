import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '../shared/types'

const api = {
  // scan
  scanStart: () => ipcRenderer.invoke(IPC.SCAN_START),
  scanSingle: (path: string) => ipcRenderer.invoke(IPC.SCAN_SINGLE, { path }),

  // analyze
  analyzeSingle: (path: string, force: boolean) =>
    ipcRenderer.invoke(IPC.ANALYZE_SINGLE, { path, force }),
  analyzeAll: (paths: string[]) =>
    ipcRenderer.invoke(IPC.ANALYZE_ALL + ':batch', { paths }),
  cancelAnalysis: () => ipcRenderer.invoke(IPC.ANALYZE_CANCEL),

  // detail
  getDetail: (path: string) => ipcRenderer.invoke(IPC.DETAIL_GET, { path }),

  // cache
  clearCache: () => ipcRenderer.invoke(IPC.CACHE_CLEAR),
  getCacheStats: () => ipcRenderer.invoke(IPC.CACHE_STATS),
  saveCacheEntry: (path: string, result: unknown, size: number) =>
    ipcRenderer.invoke(IPC.CACHE_SET, { path, result, size }),

  // settings
  getSettings: () => ipcRenderer.invoke(IPC.SETTINGS_GET),
  saveSettings: (settings: Record<string, unknown>) =>
    ipcRenderer.invoke(IPC.SETTINGS_SAVE, settings),
  testConnection: (endpoint: string, apiKey: string, model: string) =>
    ipcRenderer.invoke(IPC.SETTINGS_TEST_CONNECTION, { endpoint, apiKey, model }),
  getApiKey: () => ipcRenderer.invoke(IPC.SETTINGS_GET_API_KEY),

  // shell
  openExplorer: (path: string) => ipcRenderer.invoke(IPC.SHELL_OPEN_EXPLORER, { path }),
  copyToClipboard: (text: string) => ipcRenderer.invoke(IPC.CLIPBOARD_COPY, { text }),

  // events (main → renderer)
  on: (channel: string, callback: (...args: unknown[]) => void) => {
    const validChannels = [
      IPC.SCAN_PROGRESS, IPC.SCAN_DIRECTORY, IPC.SCAN_COMPLETE,
      IPC.ANALYSIS_RESULT, IPC.ANALYSIS_BATCH_PROGRESS,
      IPC.ANALYSIS_BATCH_RESULTS, IPC.ANALYSIS_BATCH_COMPLETE,
      IPC.ANALYSIS_ERROR, IPC.CACHE_RESTORED,
      'app:ready',
    ]
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (_event, ...args) => callback(...args))
    }
  },
  off: (channel: string, callback: (...args: unknown[]) => void) => {
    ipcRenderer.removeListener(channel, callback)
  },
}

contextBridge.exposeInMainWorld('electronAPI', api)

export type ElectronAPI = typeof api
