// Ratings from the Google Places API (New), for OpenStreetMap listings (Google listings carry their own).
// A VITE_ key is visible in the browser, so restrict it to your site in Google Cloud.
import type { Place, Rating } from '../types'
import { googleKey, SEARCH_URL } from './google'

export const RATED_LIMIT = 20 // only the nearest results are looked up, to keep API costs low

const cache = new Map<string, Promise<Rating | null>>()
export const clearRatingsCache = () => cache.clear()

async function lookup(p: Place): Promise<Rating | null> {
  const r = await fetch(SEARCH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': googleKey(),
      'X-Goog-FieldMask': 'places.displayName,places.rating,places.userRatingCount,places.googleMapsUri',
    },
    body: JSON.stringify({
      textQuery: [p.name, p.address].filter(Boolean).join(', '),
      locationBias: { circle: { center: { latitude: p.lat, longitude: p.lon }, radius: 200 } },
      pageSize: 1,
    }),
  })
  if (!r.ok) throw new Error(`Google Places returned ${r.status}`)
  const hit = ((await r.json()) as { places?: { rating?: number; userRatingCount?: number; googleMapsUri?: string }[] }).places?.[0]
  if (!hit?.rating) return null
  return { stars: hit.rating, count: hit.userRatingCount || 0, source: 'google', url: hit.googleMapsUri || '' }
}

/** Resolves to { [placeId]: rating | null } for the nearest RATED_LIMIT places. */
export async function fetchRatings(places: Place[]): Promise<Record<string, Rating | null>> {
  const todo = [...places].sort((a, b) => a.distanceMi - b.distanceMi).slice(0, RATED_LIMIT)
  const out: Record<string, Rating | null> = {}
  await Promise.all(todo.map(async (p) => {
    if (!cache.has(p.id)) cache.set(p.id, lookup(p).catch(() => null))
    out[p.id] = await cache.get(p.id)!
  }))
  return out
}

// Rating weighted by review count, so 4.9 from 3 reviews doesn't beat 4.6 from 300.
const PRIOR_COUNT = 10, PRIOR_STARS = 3.5
export const score = (r: Rating | null | undefined): number =>
  r ? (r.count * r.stars + PRIOR_COUNT * PRIOR_STARS) / (r.count + PRIOR_COUNT) : -1
