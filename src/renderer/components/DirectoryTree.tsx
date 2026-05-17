import { useState } from 'react'
import { useStore } from '../store'
import { DirectoryNode } from './DirectoryNode'
import { ScanProgress } from './ScanProgress'
import { scanApi } from '../api'
import { SCAN_AREAS } from '../../main/paths'
import { useAnalysis } from '../hooks/useAnalysis'
import type { DirEntry } from '../../shared/types'

export function DirectoryTree() {
  const { directories, scanStatus, scanProgress } = useStore()
  const [collapsedAreas, setCollapsedAreas] = useState<Set<string>>(new Set())
  const { analyzeAll } = useAnalysis()

  const toggleArea = (area: string) => {
    setCollapsedAreas(prev => {
      const next = new Set(prev)
      if (next.has(area)) next.delete(area)
      else next.add(area)
      return next
    })
  }

  const handleRescan = () => scanApi.start()

  const grouped = new Map<string, DirEntry[]>()
  SCAN_AREAS.forEach(a => grouped.set(a.area, []))
  directories.forEach((entry) => {
    const g = grouped.get(entry.area)
    if (g) g.push(entry)
  })

  const isScanning = scanStatus === 'scanning'

  return (
    <div className="flex flex-col h-full bg-[#252526]">
      <div className="flex gap-2 p-2 border-b border-gray-700">
        <button onClick={handleRescan} disabled={isScanning}
          className="flex-1 px-2 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 text-gray-200 rounded transition-colors disabled:opacity-50">
          🔄 重新扫描
        </button>
        <button onClick={analyzeAll} disabled={isScanning}
          className="flex-1 px-2 py-1.5 text-xs bg-blue-700 hover:bg-blue-600 text-white rounded transition-colors disabled:opacity-50">
          🤖 全部分析
        </button>
      </div>

      {isScanning && scanProgress && (
        <ScanProgress current={scanProgress.current} total={scanProgress.total} />
      )}

      <div className="flex-1 overflow-y-auto py-1">
        {SCAN_AREAS.map(areaCfg => {
          const entries = (grouped.get(areaCfg.area) || []).sort(
            (a, b) => a.path.localeCompare(b.path)
          )
          const isCollapsed = collapsedAreas.has(areaCfg.area)

          return (
            <div key={areaCfg.area}>
              <div
                className="flex items-center gap-2 px-3 py-1.5 cursor-pointer text-xs text-gray-400 hover:text-gray-200 font-medium uppercase tracking-wider"
                onClick={() => toggleArea(areaCfg.area)}
              >
                <span>{isCollapsed ? '▶' : '▼'}</span>
                <span>{areaCfg.label}</span>
                <span className="text-gray-600">({entries.length})</span>
              </div>
              {!isCollapsed && entries.map(e => (
                <DirectoryNode key={e.path} entry={e} />
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
