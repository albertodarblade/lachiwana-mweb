import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { searchGlobal } from '../api/search'

export function useGlobalSearch(query, { limit = 50, debounceMs = 650 } = {}) {
  const rawQuery = (query ?? '').trim()
  const [debouncedQuery, setDebouncedQuery] = useState('')

  useEffect(() => {
    if (!rawQuery) {
      setDebouncedQuery('')
      return undefined
    }

    const timer = setTimeout(() => setDebouncedQuery(rawQuery), debounceMs)
    return () => clearTimeout(timer)
  }, [rawQuery, debounceMs])

  const result = useQuery({
    queryKey: ['global-search', debouncedQuery, limit],
    queryFn: ({ signal }) => searchGlobal(debouncedQuery, limit, signal),
    enabled: debouncedQuery.length > 0,
    staleTime: 60_000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    retry: false,
    select: (res) => res?.data ?? res ?? null,
  })

  return { ...result, debouncedQuery }
}
