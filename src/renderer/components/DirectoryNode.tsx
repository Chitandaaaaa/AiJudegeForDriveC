import { useStore } from '../store'
import { StatusBadge } from './StatusBadge'
import type { DirEntry } from '../../shared/types'
import { detailApi } from '../api'

export function DirectoryNode({ entry, depth = 0 }: { entry: DirEntry; depth?: number }) {
  const { selectedPath, setSelectedPath, setContextMenu } = useStore()
  const isSelected = selectedPath === entry.path
  const opacity = entry.analyzable ? 'opacity-100' : 'opacity-40'

  const handleClick = async () => {
    setSelectedPath(entry.path)
    try {
      const fresh = await detailApi.get(entry.path)
      useStore.getState().addDirectories([fresh])
    } catch { /* ignore */ }
  }

  const handleDoubleClick = () => {
    if (entry.analyzable && !entry.analysis) {
      const event = new CustomEvent('analyze-request', { detail: entry.path })
      window.dispatchEvent(event)
    }
  }

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY, path: entry.path })
  }

  const verdict = entry.analysis?.verdict
  const cacheStatus = entry.cacheStatus

  return (
    <div>
      <div
        className={`flex items-center gap-2 py-1 px-3 cursor-pointer rounded mx-1 text-sm
          ${isSelected ? 'bg-blue-900/40 text-white' : 'text-gray-300 hover:bg-gray-700/50'}
          ${opacity} transition-colors`}
        style={{ paddingLeft: `${12 + depth * 16}px` }}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
      >
        <span className="text-xs w-4 text-center">
          {entry.analyzable ? '📁' : '🚫'}
        </span>
        <span className="truncate flex-1">{entry.path.split('\\').pop()}</span>
        <StatusBadge verdict={verdict} cacheStatus={cacheStatus} />
      </div>
    </div>
  )
}
