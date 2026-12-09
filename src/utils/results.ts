import type { Place, Rating, SectorFilter, SortKey } from '../types'
import { score } from '../services/ratings'

/** Lower-cases and drops "Dr", punctuation and extra spaces, for name matching. */
export const norm = (s: string) =>
  s.toLowerCase().replace(/\bdr\.?\s+/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim()

/** True when every word typed appears in the practice name or one of its doctors. */
export function matchesName(p: Place, who: string): boolean {
  const q = norm(who)
  if (!q) return true
  const hay = norm([p.name, ...p.doctors].join(' | '))
  return q.split(' ').every((w) => hay.includes(w))
}

export interface ResultFilters {
  radius: number
  sector: SectorFilter
  text: string
  sort: SortKey
  ratingOf: (p: Place) => Rating | null
}

export const inSector = (p: Place, sector: SectorFilter) =>
  sector === 'all' || (sector === 'nhs' ? p.sector.includes('nhs') : p.sector === sector)

/** The places to show, filtered and sorted. */
export function visiblePlaces(places: Place[], { radius, sector, text, sort, ratingOf }: ResultFilters): Place[] {
  const q = text.trim().toLowerCase()
  return places
    .filter((p) => p.distanceMi <= radius)
    .filter((p) => inSector(p, sector))
    .filter((p) => !q || `${p.name} ${p.address} ${p.speciality} ${p.doctors.join(' ')}`.toLowerCase().includes(q))
    .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name)
      : sort === 'rating' ? (score(ratingOf(b)) - score(ratingOf(a))) || a.distanceMi - b.distanceMi
      : a.distanceMi - b.distanceMi)
}

export function sectorCounts(places: Place[]): Record<SectorFilter, number> {
  return {
    all: places.length,
    nhs: places.filter((p) => inSector(p, 'nhs')).length,
    private: places.filter((p) => inSector(p, 'private')).length,
  }
}

/** A website as a full URL. */
export const siteUrl = (w: string) => (w.startsWith('http') ? w : `https://${w}`)
