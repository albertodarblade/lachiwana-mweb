import { useMutation } from '@tanstack/react-query'
import { f7 } from 'framework7-react'
import { updateRecurrentTask } from '../api/recurrentTasks'
import queryClient from '../queryClient'

export function useUpdateRecurrentTask(notebookId) {
  return useMutation({
    mutationFn: ({ recurrentTaskId, ...payload }) =>
      updateRecurrentTask(notebookId, recurrentTaskId, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['recurrentTask', notebookId, variables.recurrentTaskId] })
      queryClient.invalidateQueries({ queryKey: ['recurrentTasks', notebookId] })
      queryClient.invalidateQueries({ queryKey: ['recurrentOccurrences', notebookId] })
    },
    onError: (err) => {
      f7.toast.create({
        text: err?.message ?? 'Error al guardar la tarea recurrente. Intenta de nuevo.',
        closeTimeout: 3000,
        position: 'top',
      }).open()
    },
  })
}
