import { useQuery } from '@tanstack/react-query'
import { getRecurrentTask } from '../api/recurrentTasks'
import queryClient from '../queryClient'

export function useRecurrentTask(notebookId, recurrentTaskId, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['recurrentTask', notebookId, recurrentTaskId],
    queryFn: () => getRecurrentTask(notebookId, recurrentTaskId),
    enabled: enabled && !!notebookId && !!recurrentTaskId,
    select: (res) => res?.data ?? res,
    initialData: () => {
      const all = queryClient.getQueriesData({ queryKey: ['recurrentTasks', notebookId] })
      for (const [, data] of all) {
        const list = data?.data ?? data
        if (!Array.isArray(list)) continue
        const task = list.find((t) => t.id === recurrentTaskId)
        if (task) return data?.data ? { ...data, data: task } : task
      }
      return undefined
    },
  })
}
