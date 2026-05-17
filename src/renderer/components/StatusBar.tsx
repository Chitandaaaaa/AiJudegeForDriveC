import { useStore } from '../store'

export function StatusBar() {
  const { scanStatus, directories } = useStore()

  const total = directories.size
  let analyzed = 0
  directories.forEach(e => { if (e.analysis) analyzed++ })

  return (
    <div className="flex items-center justify-between h-6 bg-[#007ACC] px-3 text-xs text-white select-none">
      <span>扫描状态: {scanStatus === 'scanning' ? '扫描中...' : scanStatus === 'done' ? '已完成' : '就绪'}</span>
      <span>缓存: {analyzed}/{total} 已分析</span>
    </div>
  )
}
