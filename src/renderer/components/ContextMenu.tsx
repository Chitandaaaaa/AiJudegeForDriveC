import { useEffect, useRef } from 'react'
import { useStore } from '../store'
import { shellApi } from '../api'
import { useAnalysis } from '../hooks/useAnalysis'

export function ContextMenu() {
  const { contextMenu, setContextMenu, directories } = useStore()
  const ref = useRef<HTMLDivElement>(null)
  const { analyzeSingle, reanalyze } = useAnalysis()

  useEffect(() => {
    const handler = () => setContextMenu(null)
    document.addEventListener('click', handler)
    return () => document.removeEventListener('click', handler)
  }, [])

  if (!contextMenu) return null

  const entry = directories.get(contextMenu.path)
  const hasAnalysis = !!entry?.analysis

  return (
    <div ref={ref}
      className="fixed z-50 bg-[#2D2D2D] border border-gray-600 rounded-lg shadow-xl py-1 min-w-[180px] text-sm"
      style={{ left: contextMenu.x, top: contextMenu.y }}>
      <button onClick={() => {
        if (hasAnalysis) reanalyze(contextMenu.path)
        else analyzeSingle(contextMenu.path)
        setContextMenu(null)
      }}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-700 text-gray-200 transition-colors">
        {hasAnalysis ? '🔄 重新分析' : '🔍 分析此文件夹'}
      </button>
      <div className="border-t border-gray-600 my-1" />
      <button onClick={() => { shellApi.openExplorer(contextMenu.path); setContextMenu(null) }}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-700 text-gray-200 transition-colors">
        📂 在资源管理器中打开
      </button>
      <button onClick={() => { shellApi.copyToClipboard(contextMenu.path); setContextMenu(null) }}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-700 text-gray-200 transition-colors">
        📋 复制文件夹路径
      </button>
    </div>
  )
}
