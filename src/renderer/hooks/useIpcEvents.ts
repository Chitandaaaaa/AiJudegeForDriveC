import { useEffect } from 'react'
import { onEvent, offEvent } from '../api'
import { useStore } from '../store'
import { IPC } from '../../shared/types'
import type { DirEntry, AnalysisResult } from '../../shared/types'

export function useIpcEvents() {
  const {
    setScanProgress, setScanStatus, addDirectories,
    updateAnalysisResult, updateAnalysisResults,
    setAnalysisStatus, setBatchProgress,
    setSettings,
  } = useStore()

  useEffect(() => {
    const onAppReady = (data: unknown) => {
      const d = data as { apiConfigured: boolean }
      const s = useStore.getState().settings
      if (s) setSettings({ ...s, apiConfigured: d.apiConfigured })
    }

    const onScanProgress = (data: unknown) => {
      const d = data as { current: number; total: number }
      setScanStatus('scanning')
      setScanProgress(d)
    }
    const onScanDirectory = (data: unknown) => {
      addDirectories([data as DirEntry])
    }
    const onScanComplete = () => {
      setScanStatus('done')
      setScanProgress(null)
    }

    const onAnalysisResult = (data: unknown) => {
      const d = data as AnalysisResult & { path: string }
      updateAnalysisResult(d.path, d)
    }
    const onBatchProgress = (data: unknown) => {
      setBatchProgress(data as { total: number; completed: number })
    }
    const onBatchResults = (data: unknown) => {
      const d = data as { results: (AnalysisResult & { path: string })[] }
      updateAnalysisResults(d.results)
    }
    const onBatchComplete = () => {
      setAnalysisStatus('idle')
      setBatchProgress(null)
    }
    const onAnalysisError = (data: unknown) => {
      const d = data as { path: string; error: string }
      console.error(`Analysis error for ${d.path}: ${d.error}`)
      setAnalysisStatus('idle')
    }

    onEvent('app:ready', onAppReady)
    onEvent(IPC.SCAN_PROGRESS, onScanProgress)
    onEvent(IPC.SCAN_DIRECTORY, onScanDirectory)
    onEvent(IPC.SCAN_COMPLETE, onScanComplete)
    onEvent(IPC.ANALYSIS_RESULT, onAnalysisResult)
    onEvent(IPC.ANALYSIS_BATCH_PROGRESS, onBatchProgress)
    onEvent(IPC.ANALYSIS_BATCH_RESULTS, onBatchResults)
    onEvent(IPC.ANALYSIS_BATCH_COMPLETE, onBatchComplete)
    onEvent(IPC.ANALYSIS_ERROR, onAnalysisError)

    return () => {
      offEvent('app:ready', onAppReady)
      offEvent(IPC.SCAN_PROGRESS, onScanProgress)
      offEvent(IPC.SCAN_DIRECTORY, onScanDirectory)
      offEvent(IPC.SCAN_COMPLETE, onScanComplete)
      offEvent(IPC.ANALYSIS_RESULT, onAnalysisResult)
      offEvent(IPC.ANALYSIS_BATCH_PROGRESS, onBatchProgress)
      offEvent(IPC.ANALYSIS_BATCH_RESULTS, onBatchResults)
      offEvent(IPC.ANALYSIS_BATCH_COMPLETE, onBatchComplete)
      offEvent(IPC.ANALYSIS_ERROR, onAnalysisError)
    }
  }, [])
}
