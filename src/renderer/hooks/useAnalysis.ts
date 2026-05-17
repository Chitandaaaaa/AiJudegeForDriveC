import { useCallback } from 'react'
import { analyzeApi, cacheApi } from '../api'
import { useStore } from '../store'

export function useAnalysis() {
  const store = useStore()

  const analyzeSingle = useCallback(async (path: string) => {
    const dir = store.directories.get(path)
    if (!dir) return

    store.setAnalysisStatus('analyzing')
    store.setAnalyzingPath(path)

    try {
      const result = await analyzeApi.single(path, false)
      store.updateAnalysisResult(path, result)
      await cacheApi.save(path, result, dir.metadata.size ?? 0)
    } catch (err) {
      console.error('Analysis failed:', err)
      store.setAnalysisStatus('idle')
      store.setAnalyzingPath(null)
    }
  }, [store.directories])

  const analyzeAll = useCallback(async () => {
    const unanalyzedPaths: string[] = []
    store.directories.forEach((entry) => {
      if (entry.analyzable && !entry.analysis) {
        unanalyzedPaths.push(entry.path)
      }
    })

    if (unanalyzedPaths.length === 0) return

    store.setAnalysisStatus('batch-analyzing')
    await analyzeApi.all(unanalyzedPaths)
  }, [store.directories])

  const reanalyze = useCallback(async (path: string) => {
    const dir = store.directories.get(path)
    if (!dir) return

    store.setAnalysisStatus('analyzing')
    store.setAnalyzingPath(path)

    try {
      const result = await analyzeApi.single(path, true)
      store.updateAnalysisResult(path, result)
      await cacheApi.save(path, result, dir.metadata.size ?? 0)
    } catch (err) {
      console.error('Reanalysis failed:', err)
      store.setAnalysisStatus('idle')
      store.setAnalyzingPath(null)
    }
  }, [store.directories])

  return { analyzeSingle, analyzeAll, reanalyze }
}
