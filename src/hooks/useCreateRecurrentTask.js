import { useMutation } from '@tanstack/react-query'
import { f7 } from 'framework7-react'
import { createRecurrentTask } from '../api/recurrentTasks'
import queryClient from '../queryClient'

export function useCreateRecurrentTask(notebookId) {
  return useMutation({
    mutationFn: (payload) => createRecurrentTask(notebookId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurrentTasks', notebookId] })
      queryClient.invalidateQueries({ queryKey: ['recurrentOccurrences', notebookId] })
    },
    onError: (err) => {
      f7.toast.create({
        text: err?.message ?? 'Error al crear la tarea recurrente. Intenta de nuevo.',
        closeTimeout: 3000,
        position: 'top',
      }).open()
    },
  })
}
