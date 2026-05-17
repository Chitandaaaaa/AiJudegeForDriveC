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
    const onAppReady = (data: { apiConfigured: boolean }) => {
      setSettings({ ...useStore.getState().settings!, apiConfigured: data.apiConfigured } as never)
    }

    const onScanProgress = (data: { current: number; total: number }) => {
      setScanStatus('scanning')
      setScanProgress(data)
    }
    const onScanDirectory = (entry: DirEntry) => {
      addDirectories([entry])
    }
    const onScanComplete = () => {
      setScanStatus('done')
      setScanProgress(null)
    }

    const onAnalysisResult = (result: AnalysisResult & { path: string }) => {
      updateAnalysisResult(result.path, result)
    }
    const onBatchProgress = (data: { total: number; completed: number }) => {
      setBatchProgress(data)
    }
    const onBatchResults = (data: { results: (AnalysisResult & { path: string })[] }) => {
      updateAnalysisResults(data.results)
    }
    const onBatchComplete = () => {
      setAnalysisStatus('idle')
      setBatchProgress(null)
    }
    const onAnalysisError = (data: { path: string; error: string }) => {
      console.error(`Analysis error for ${data.path}: ${data.error}`)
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
