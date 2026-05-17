import { create } from 'zustand'
import type { DirEntry, AnalysisResult, AppSettings } from '../shared/types'

interface AppState {
  // scan
  scanStatus: 'idle' | 'scanning' | 'done'
  scanProgress: { current: number; total: number } | null
  directories: Map<string, DirEntry>

  // selection
  selectedPath: string | null

  // analysis
  analysisStatus: 'idle' | 'analyzing' | 'batch-analyzing'
  batchProgress: { total: number; completed: number } | null
  analyzingPath: string | null

  // settings
  settings: AppSettings | null
  settingsOpen: boolean

  // context menu
  contextMenu: { x: number; y: number; path: string } | null

  // actions
  setScanStatus: (s: AppState['scanStatus']) => void
  setScanProgress: (p: AppState['scanProgress']) => void
  addDirectories: (entries: DirEntry[]) => void
  setSelectedPath: (path: string | null) => void
  updateAnalysisResult: (path: string, result: AnalysisResult) => void
  updateAnalysisResults: (results: (AnalysisResult & { path: string })[]) => void
  clearAnalysis: (path: string) => void
  setAnalysisStatus: (s: AppState['analysisStatus']) => void
  setBatchProgress: (p: AppState['batchProgress']) => void
  setAnalyzingPath: (p: string | null) => void
  setSettings: (s: AppSettings) => void
  setSettingsOpen: (b: boolean) => void
  setContextMenu: (m: AppState['contextMenu']) => void
  clearAllResults: () => void
}

export const useStore = create<AppState>((set, get) => ({
  scanStatus: 'idle',
  scanProgress: null,
  directories: new Map(),
  selectedPath: null,
  analysisStatus: 'idle',
  batchProgress: null,
  analyzingPath: null,
  settings: null,
  settingsOpen: false,
  contextMenu: null,

  setScanStatus: (s) => set({ scanStatus: s }),
  setScanProgress: (p) => set({ scanProgress: p }),
  addDirectories: (entries) => {
    const dirs = new Map(get().directories)
    for (const e of entries) dirs.set(e.path, e)
    set({ directories: dirs })
  },
  setSelectedPath: (path) => set({ selectedPath: path }),
  updateAnalysisResult: (path, result) => {
    const dirs = new Map(get().directories)
    const existing = dirs.get(path)
    if (existing) {
      dirs.set(path, { ...existing, analysis: { ...result, fromCache: false, expired: false } })
      set({ directories: dirs, analysisStatus: 'idle', analyzingPath: null })
    }
  },
  updateAnalysisResults: (results) => {
    const dirs = new Map(get().directories)
    for (const r of results) {
      const existing = dirs.get(r.path)
      if (existing) {
        dirs.set(r.path, { ...existing, analysis: { ...r, fromCache: false, expired: false } })
      }
    }
    set({ directories: dirs, analysisStatus: 'idle', batchProgress: null })
  },
  clearAnalysis: (path) => {
    const dirs = new Map(get().directories)
    const existing = dirs.get(path)
    if (existing) {
      dirs.set(path, { ...existing, analysis: null })
      set({ directories: dirs })
    }
  },
  setAnalysisStatus: (s) => set({ analysisStatus: s }),
  setBatchProgress: (p) => set({ batchProgress: p }),
  setAnalyzingPath: (p) => set({ analyzingPath: p }),
  setSettings: (s) => set({ settings: s }),
  setSettingsOpen: (b) => set({ settingsOpen: b }),
  setContextMenu: (m) => set({ contextMenu: m }),
  clearAllResults: () => {
    const dirs = new Map(get().directories)
    for (const [k, v] of dirs) {
      dirs.set(k, { ...v, analysis: null })
    }
    set({ directories: dirs })
  },
}))
