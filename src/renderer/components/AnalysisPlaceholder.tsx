export function AnalysisPlaceholder({ onAnalyze }: { onAnalyze: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <div className="text-4xl mb-3">🤖</div>
      <p className="mb-1">此文件夹尚未分析</p>
      <p className="text-xs mb-4">点击下方按钮，AI 将判断是否可以安全删除</p>
      <button onClick={onAnalyze}
        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm">
        🔍 分析此文件夹
      </button>
      <p className="text-xs mt-3 text-gray-500">分析消耗约 200-500 tokens</p>
    </div>
  )
}

export function AnalysisLoading({ onCancel }: { onCancel: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <div className="text-4xl mb-3 animate-bounce">🤖</div>
      <p className="mb-3">AI 正在分析...</p>
      <div className="w-48 bg-gray-700 rounded-full h-1.5 mb-4 animate-pulse">
        <div className="bg-blue-500 h-1.5 rounded-full w-2/3" />
      </div>
      <button onClick={onCancel}
        className="px-3 py-1 text-sm text-gray-400 hover:text-white transition-colors">
        取消
      </button>
    </div>
  )
}

export function AnalysisError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className="text-4xl mb-3">❌</div>
      <p className="text-red-400 mb-1">分析失败</p>
      <p className="text-sm text-gray-400 mb-4">{error}</p>
      <button onClick={onRetry}
        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">
        重试
      </button>
    </div>
  )
}
