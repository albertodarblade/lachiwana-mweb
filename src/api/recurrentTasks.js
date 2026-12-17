import { get, post, patch, del } from './client'

export const listRecurrentTasks = (notebookId, params = {}) => {
  const query = new URLSearchParams()
  if (params.isCompleted != null) query.set('isCompleted', params.isCompleted)
  if (params.assignedTo) query.set('assignedTo', params.assignedTo)
  if (params.tags?.length) params.tags.forEach((t) => query.append('tags', t))
  if (params.daysOfWeek?.length) params.daysOfWeek.forEach((d) => query.append('daysOfWeek', d))
  const qs = query.toString()
  return get(`/api/v1/notebooks/${notebookId}/recurrent-tasks${qs ? `?${qs}` : ''}`)
}

export const getRecurrentTask = (notebookId, recurrentTaskId) =>
  get(`/api/v1/notebooks/${notebookId}/recurrent-tasks/${recurrentTaskId}`)

export const createRecurrentTask = (notebookId, payload) =>
  post(`/api/v1/notebooks/${notebookId}/recurrent-tasks`, payload)

export const updateRecurrentTask = (notebookId, recurrentTaskId, payload) =>
  patch(`/api/v1/notebooks/${notebookId}/recurrent-tasks/${recurrentTaskId}`, payload)

export const deleteRecurrentTask = (notebookId, recurrentTaskId) =>
  del(`/api/v1/notebooks/${notebookId}/recurrent-tasks/${recurrentTaskId}`)

// Without `date`, the backend resolves "today" in each series' own timezone.
export const listRecurrentOccurrences = (notebookId, params = {}) => {
  const query = new URLSearchParams()
  if (params.date) query.set('date', params.date)
  const qs = query.toString()
  return get(`/api/v1/notebooks/${notebookId}/recurrent-tasks/occurrences${qs ? `?${qs}` : ''}`)
}

export const completeRecurrentOccurrence = (notebookId, recurrentTaskId, payload = {}) =>
  post(`/api/v1/notebooks/${notebookId}/recurrent-tasks/${recurrentTaskId}/complete`, payload)

export const uncompleteRecurrentOccurrence = (notebookId, recurrentTaskId, occurrenceDate) => {
  const query = new URLSearchParams()
  if (occurrenceDate) query.set('occurrenceDate', occurrenceDate)
  const qs = query.toString()
  return del(`/api/v1/notebooks/${notebookId}/recurrent-tasks/${recurrentTaskId}/complete${qs ? `?${qs}` : ''}`)
}
