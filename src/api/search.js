import { get } from './client'

export const searchGlobal = (q, limit = 50, signal) => {
  const query = new URLSearchParams()
  query.set('q', q)
  query.set('limit', String(limit))
  return get(`/api/v1/search?${query.toString()}`, { signal })
}
