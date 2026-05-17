import { useStore } from '../store'
import { OverviewPanel } from './OverviewPanel'
import { MetadataCard } from './MetadataCard'
import { AnalysisCard } from './AnalysisCard'
import { AnalysisPlaceholder, AnalysisLoading } from './AnalysisPlaceholder'
import { useAnalysis } from '../hooks/useAnalysis'

export function DetailPanel() {
  const { selectedPath, directories, analysisStatus, analyzingPath } = useStore()
  const { analyzeSingle, reanalyze } = useAnalysis()

  const entry = selectedPath ? directories.get(selectedPath) : null

  if (!entry) {
    return <div className="flex-1 overflow-y-auto"><OverviewPanel /></div>
  }

  const isAnalyzing = analysisStatus === 'analyzing' && analyzingPath === entry.path

  return (
    <div className="flex flex-col h-full">
      <div className="border-b border-gray-700">
        <MetadataCard entry={entry} />
      </div>

      <div className="flex-1 overflow-y-auto">
        {!entry.analyzable ? null : isAnalyzing ? (
          <AnalysisLoading onCancel={() => window.electronAPI.cancelAnalysis()} />
        ) : entry.analysis ? (
          <AnalysisCard
            result={entry.analysis}
            expired={entry.cacheStatus === 'expired'}
            onReanalyze={() => reanalyze(entry.path)}
          />
        ) : (
          <AnalysisPlaceholder onAnalyze={() => analyzeSingle(entry.path)} />
        )}
      </div>
    </div>
  )
}
