import type { Verdict, CacheStatus } from '../../shared/types'

const verdictColors: Record<Verdict, string> = {
  safe: '#22C55E', caution: '#EAB308', danger: '#EF4444', unknown: '#8B5CF6',
}

export function StatusBadge({ verdict, cacheStatus }: { verdict?: Verdict; cacheStatus: CacheStatus }) {
  if (cacheStatus === 'expired') {
    return <span className="inline-block w-2.5 h-2.5 rounded-full border border-gray-400 animate-pulse" />
  }
  if (!verdict) {
    return <span className="inline-block w-2.5 h-2.5 rounded-full bg-gray-500" />
  }
  return <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: verdictColors[verdict] }} />
}
