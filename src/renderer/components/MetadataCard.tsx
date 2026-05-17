import { shellApi } from '../api'
import type { DirEntry } from '../../shared/types'

export function MetadataCard({ entry }: { entry: DirEntry }) {
  const { metadata, analyzable, unanalyzableReason, analysis } = entry

  if (!analyzable) {
    return (
      <div className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-xl">🚫</span>
          <div>
            <div className="text-gray-200 font-medium">无法分析</div>
            <div className="text-xs text-gray-400 truncate max-w-md">{entry.path}</div>
          </div>
        </div>
        <div className="bg-red-900/20 border border-red-800 rounded p-3 text-sm text-red-300">
          ⚠ 此目录无法进行分析
          <div className="text-xs mt-1 text-gray-400">原因: {unanalyzableReason}</div>
        </div>
      </div>
    )
  }

  const label = entry.path.split('\\').pop() || entry.path
  const verdictColors: Record<string, string> = { safe: '#22C55E', caution: '#EAB308', danger: '#EF4444', unknown: '#8B5CF6' }

  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xl">📁</span>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="text-gray-200 font-medium">{label}</span>
            {analysis?.verdict && (
              <span className="text-xs px-1.5 py-0.5 rounded font-medium"
                style={{ backgroundColor: verdictColors[analysis.verdict] + '30', color: verdictColors[analysis.verdict] }}>
                {analysis.verdict.toUpperCase()}
              </span>
            )}
          </div>
          <div className="text-xs text-gray-400 truncate max-w-md">{entry.path}</div>
        </div>
      </div>

      <div className="bg-[#2D2D2D] rounded p-3 text-sm space-y-1.5 text-gray-300">
        <div className="flex justify-between">
          <span className="text-gray-500">大小</span>
          <span>{metadata.size ? formatSize(metadata.size) : '未知 (待优化)'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">创建时间</span>
          <span>{metadata.createdAt ? new Date(metadata.createdAt).toLocaleDateString('zh-CN') : '未知'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">最后修改</span>
          <span>{metadata.modifiedAt ? new Date(metadata.modifiedAt).toLocaleString('zh-CN') : '未知'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">最后访问</span>
          <span>{metadata.accessedAt ? new Date(metadata.accessedAt).toLocaleString('zh-CN') : '未知'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">子项数量</span>
          <span>{metadata.childCount}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">属性</span>
          <span className="text-xs">{metadata.attributes || 'Directory'}</span>
        </div>
      </div>

      <button onClick={() => shellApi.openExplorer(entry.path)}
        className="mt-3 text-xs text-blue-400 hover:text-blue-300 transition-colors">
        📂 在资源管理器中打开
      </button>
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
