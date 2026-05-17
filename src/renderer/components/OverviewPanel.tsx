import { useStore } from '../store'
import { useAnalysis } from '../hooks/useAnalysis'
import type { Verdict } from '../../shared/types'

export function OverviewPanel() {
  const { directories } = useStore()
  const { analyzeAll } = useAnalysis()

  const total = directories.size
  const counts: Record<Verdict | 'none', number> = { safe: 0, caution: 0, danger: 0, unknown: 0, none: 0 }
  let releasableSize = 0

  directories.forEach((entry) => {
    const v = entry.analysis?.verdict
    if (v) counts[v]++
    else counts.none++
    if (v === 'safe') releasableSize += entry.metadata.size ?? 0
  })

  return (
    <div className="flex flex-col items-center py-12 text-gray-300">
      <div className="text-4xl mb-3">📂</div>
      <p className="mb-1">请从左侧选择一个文件夹</p>
      <p className="text-xs text-gray-500 mb-6">点击文件夹查看详情和 AI 分析</p>

      <div className="w-80 bg-[#2D2D2D] rounded-lg p-4 border border-gray-700">
        <div className="text-sm font-medium mb-2">📊 概览</div>
        <div className="space-y-1 text-xs text-gray-400">
          <div className="flex justify-between">
            <span>总文件夹: {total}</span>
            <span>⬤ 未分析: {counts.none}</span>
          </div>
          <div className="flex justify-between text-[#22C55E]">
            <span>🟢 可删除: {counts.safe}</span>
          </div>
          <div className="flex justify-between text-[#EAB308]">
            <span>🟡 需确认: {counts.caution}</span>
          </div>
          <div className="flex justify-between text-[#EF4444]">
            <span>🔴 不建议: {counts.danger}</span>
          </div>
          <div className="flex justify-between text-[#8B5CF6]">
            <span>❓ 未知: {counts.unknown}</span>
          </div>
          <div className="flex justify-between pt-1 border-t border-gray-600">
            <span>可释放空间:</span>
            <span>{releasableSize > 0 ? formatSize(releasableSize) : '--'}</span>
          </div>
        </div>
        {counts.none > 0 && (
          <button onClick={analyzeAll}
            className="w-full mt-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white text-xs rounded transition-colors">
            🤖 全部分析 ({counts.none} 个)
          </button>
        )}
      </div>
    </div>
  )
}

function formatSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}
