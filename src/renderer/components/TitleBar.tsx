import { useStore } from '../store'

export function TitleBar() {
  const setSettingsOpen = useStore(s => s.setSettingsOpen)

  return (
    <div className="flex items-center justify-between h-8 bg-[#1E1E1E] px-3 border-b border-gray-800 drag-region select-none">
      <div className="text-xs text-gray-400">AI 裁判 · C盘版</div>
      <div className="flex items-center gap-1 no-drag">
        <button onClick={() => setSettingsOpen(true)}
          className="w-7 h-6 flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-700 rounded text-sm">
          ⚙
        </button>
        <button onClick={() => window.close()}
          className="w-7 h-6 flex items-center justify-center text-gray-400 hover:text-white hover:bg-red-800 rounded text-sm">
          ✕
        </button>
      </div>
    </div>
  )
}
