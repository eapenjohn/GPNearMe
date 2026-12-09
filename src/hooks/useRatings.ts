import { useEffect, useState } from 'react'
import type { Place, Rating, RatingsStatus, SortKey } from '../types'
import { fetchRatings } from '../services/ratings'
import { hasGoogleKey } from '../services/google'

/**
 * Google ratings for OpenStreetMap listings, fetched only when sorting by rating (each lookup
 * costs API credit). Google and sample listings already carry their own rating.
 */
export function useRatings(places: Place[], { sort, demo, radius }: { sort: SortKey; demo: boolean; radius: number }) {
  const [ratings, setRatings] = useState<Record<string, Rating | null>>({})
  const [status, setStatus] = useState<RatingsStatus>('idle')

  useEffect(() => {
    const todo = places.filter((p) => p.distanceMi <= radius && p.source !== 'google' && !p.rating)
    if (sort !== 'rating' || demo || !hasGoogleKey() || !todo.length) return
    let live = true
    // eslint-disable-next-line react/set-state-in-effect -- shows progress for the request started here
    setStatus('loading')
    fetchRatings(todo)
      .then((r) => { if (live) { setRatings((prev) => ({ ...prev, ...r })); setStatus('done') } })
      .catch(() => { if (live) setStatus('error') })
    return () => { live = false }
  }, [sort, places, demo, radius])

  const ratingOf = (p: Place): Rating | null => p.rating ?? ratings[p.id] ?? null
  return { ratingOf, status, ratings }
}
