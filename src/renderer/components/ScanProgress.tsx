interface Props { current: number; total: number }

export function ScanProgress({ current, total }: Props) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0
  return (
    <div className="px-3 py-2">
      <div className="text-xs text-gray-400 mb-1">⏳ 正在扫描 C 盘目录...</div>
      <div className="w-full bg-gray-700 rounded-full h-1.5">
        <div className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
