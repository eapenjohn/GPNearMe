import { useEffect, useState } from 'react'
import type { SortKey } from '../types'

export const STORE_KEY = 'doctor-search:last'

export interface SavedSearch {
  query: string
  who: string
  specId: string
  radius: number
  sort: SortKey
}

const DEFAULTS: SavedSearch = { query: '', who: '', specId: 'gp', radius: 2, sort: 'distance' }

export function loadSaved(): SavedSearch {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null') as Partial<SavedSearch> | null
    return { ...DEFAULTS, ...(raw || {}) }
  } catch {
    return DEFAULTS
  }
}

/** Search form state that is remembered between visits. */
export function useSavedSearch() {
  const [saved] = useState(loadSaved)
  const [query, setQuery] = useState(saved.query)
  const [who, setWho] = useState(saved.who)
  const [specId, setSpecId] = useState(saved.specId)
  const [radius, setRadius] = useState(saved.radius)
  const [sort, setSort] = useState<SortKey>(saved.sort)

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ query, specId, radius, who, sort }))
    } catch { /* storage unavailable */ }
  }, [query, specId, radius, who, sort])

  return { query, setQuery, who, setWho, specId, setSpecId, radius, setRadius, sort, setSort }
}
