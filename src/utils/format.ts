import type { LatLon, Place, Sector } from '../types'
import { siteUrl } from './results'

export const SECTOR_LABEL: Record<Sector, string> = { nhs: 'NHS', 'likely-nhs': 'NHS (likely)', private: 'Private', unknown: 'Not stated' }

/** The first of several numbers, e.g. "0118 1; 0118 2" -> "0118 1" */
export const firstPhone = (s: string) => s.split(/[;,]/)[0].trim()
export const tel = (s: string) => 'tel:' + firstPhone(s).replace(/[^\d+]/g, '')

/** The clinic's website, or a web search for its contact details. */
export function contactSearchUrl(p: Pick<Place, 'website' | 'address' | 'name'>): string {
  if (p.website) return siteUrl(p.website)
  const town = p.address.split(', ')[1] || ''
  return `https://duckduckgo.com/?q=${encodeURIComponent(`${p.name} ${town} phone number contact`)}`
}

// Distance ring geometry: a 400 x 400 SVG with the search radius at R.
export const RADAR = { SIZE: 400, C: 200, R: 176 }

export const ringLabel = (v: number) => (v < 1 ? v.toFixed(1) : Math.round(v * 10) / 10) + ' mi'

/** SVG position of a place: north up, scaled so the search radius fills the outer ring. */
export function plot(origin: LatLon, p: LatLon, radiusMi: number): [number, number] {
  const kLon = Math.cos((origin.lat * Math.PI) / 180)
  const dx = (p.lon - origin.lon) * 69 * kLon
  const dy = (p.lat - origin.lat) * 69
  const s = RADAR.R / radiusMi
  return [RADAR.C + dx * s, RADAR.C - dy * s]
}
