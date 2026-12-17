import { useQuery } from '@tanstack/react-query'
import { listRecurrentTasks } from '../api/recurrentTasks'

export function useRecurrentTasks(notebookId, params = {}) {
  return useQuery({
    queryKey: ['recurrentTasks', notebookId, params],
    queryFn: () => listRecurrentTasks(notebookId, params),
    enabled: !!notebookId,
    select: (res) => res?.data ?? res ?? [],
  })
}
