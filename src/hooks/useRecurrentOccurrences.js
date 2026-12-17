import { useQuery } from '@tanstack/react-query'
import { listRecurrentOccurrences } from '../api/recurrentTasks'

// "Today" is derived from each series' timezone, but the cached result still
// needs to be refreshed when the device reaches a new day.
function msUntilNextLocalMidnight() {
  const now = new Date()
  const nextMidnight = new Date(now)
  nextMidnight.setHours(24, 0, 0, 0)
  return Math.max(nextMidnight.getTime() - now.getTime(), 60 * 1000)
}

export function useRecurrentOccurrences(notebookId, params = {}) {
  return useQuery({
    queryKey: ['recurrentOccurrences', notebookId, params],
    queryFn: () => listRecurrentOccurrences(notebookId, params),
    enabled: !!notebookId,
    select: (res) => res?.data ?? res ?? [],
    refetchInterval: msUntilNextLocalMidnight,
  })
}
