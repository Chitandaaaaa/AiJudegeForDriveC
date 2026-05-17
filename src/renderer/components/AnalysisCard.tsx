import type { AnalysisResult } from '../../shared/types'
import { shellApi } from '../api'

interface Props {
  result: AnalysisResult
  expired?: boolean
  onReanalyze: () => void
}

const verdictLabels: Record<string, string> = {
  safe: '可以安全删除', caution: '删除前建议确认', danger: '不建议删除', unknown: '无法判断',
}
const verdictColors: Record<string, string> = {
  safe: '#22C55E', caution: '#EAB308', danger: '#EF4444', unknown: '#8B5CF6',
}

export function AnalysisCard({ result, expired, onReanalyze }: Props) {
  const color = verdictColors[result.verdict]

  return (
    <div className="px-4 pb-4">
      <div className="rounded-lg border-l-4 p-4" style={{
        borderLeftColor: color,
        backgroundColor: color + '15',
      }}>
        {expired && (
          <div className="text-xs text-yellow-400 mb-3">⚠ 此结果于 7 天前分析，可能已过时</div>
        )}

        <div className="flex items-center gap-2 mb-3">
          <span className="text-sm font-medium" style={{ color }}>
            {expired ? '(旧) ' : ''}AI 判定: {verdictLabels[result.verdict]}
          </span>
        </div>

        <div className="mb-3">
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>置信度</span>
            <span>{Math.round(result.confidence * 100)}%</span>
          </div>
          <div className="w-full bg-gray-700 rounded-full h-1.5">
            <div className="h-1.5 rounded-full transition-all"
              style={{ width: `${result.confidence * 100}%`, backgroundColor: color }} />
          </div>
        </div>

        <Section icon="📝" title="目录描述" content={result.description} />
        <Section icon="💡" title="判定理由" content={result.reasoning} />
        <Section icon="⚠" title="删除风险" content={result.risks} />

        <div className="text-xs text-gray-500 mt-3 space-y-0.5">
          <div>分析时间: {new Date(result.analyzedAt).toLocaleString('zh-CN')}</div>
          {result.tokenUsed && <div>消耗 Token: 约 {result.tokenUsed}</div>}
        </div>

        <div className="flex gap-2 mt-3">
          <button onClick={onReanalyze}
            className="px-3 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 text-gray-200 rounded transition-colors">
            🔄 重新分析
          </button>
          <button onClick={() => {
            shellApi.copyToClipboard(
              `[${result.verdict.toUpperCase()}] ${verdictLabels[result.verdict]}\n描述: ${result.description}\n理由: ${result.reasoning}\n风险: ${result.risks}`
            )
          }}
            className="px-3 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 text-gray-200 rounded transition-colors">
            📋 复制结果
          </button>
        </div>
      </div>
    </div>
  )
}

function Section({ icon, title, content }: { icon: string; title: string; content: string }) {
  return (
    <div className="mb-2">
      <div className="text-xs text-gray-400 mb-1">{icon} {title}</div>
      <div className="text-sm text-gray-300 leading-relaxed bg-[#00000020] rounded p-2">
        {content || '无'}
      </div>
    </div>
  )
}
