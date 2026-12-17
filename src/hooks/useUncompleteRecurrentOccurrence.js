import { useMutation } from '@tanstack/react-query'
import { f7 } from 'framework7-react'
import { uncompleteRecurrentOccurrence } from '../api/recurrentTasks'
import queryClient from '../queryClient'

export function useUncompleteRecurrentOccurrence(notebookId) {
  return useMutation({
    mutationFn: ({ recurrentTaskId, occurrenceDate }) =>
      uncompleteRecurrentOccurrence(notebookId, recurrentTaskId, occurrenceDate),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurrentOccurrences', notebookId] })
      queryClient.invalidateQueries({ queryKey: ['tasks', notebookId] })
    },
    onError: (err) => {
      f7.toast.create({
        text: err?.message ?? 'Error al desmarcar la tarea recurrente. Intenta de nuevo.',
        closeTimeout: 3000,
        position: 'top',
      }).open()
    },
  })
}
