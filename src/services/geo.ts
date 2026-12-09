// Where the user is: postcodes.io (UK postcodes, free, no key) and the browser's geolocation.
import type { LatLon, Origin } from '../types'
import { get } from './http'

const POSTCODES = 'https://api.postcodes.io'
export const METRES_PER_MILE = 1609.344

interface PostcodeResult { postcode: string; latitude: number; longitude: number; admin_district?: string }
interface OutcodeResult { outcode: string; latitude: number | null; longitude: number; admin_district?: string[] }
interface PlaceResult { name_1: string; latitude: number; longitude: number; county_unitary?: string; region?: string }

const label = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(', ')

/** Turns a postcode, outcode or town name into a search origin. */
export async function geocode(query: string): Promise<Origin> {
  const q = query.trim()
  if (!q) throw new Error('Enter a postcode or town to search.')
  const compact = encodeURIComponent(q.replace(/\s+/g, ''))

  let r = await get(`${POSTCODES}/postcodes/${compact}`)
  if (r.ok) {
    const { result: p } = (await r.json()) as { result: PostcodeResult }
    return { lat: p.latitude, lon: p.longitude, label: label(p.postcode, p.admin_district) }
  }
  r = await get(`${POSTCODES}/outcodes/${compact}`)
  if (r.ok) {
    const { result: p } = (await r.json()) as { result: OutcodeResult }
    if (p.latitude != null) return { lat: p.latitude, lon: p.longitude, label: label(p.outcode, p.admin_district?.[0]) }
  }
  r = await get(`${POSTCODES}/places?q=${encodeURIComponent(q)}&limit=1`)
  if (r.ok) {
    const { result } = (await r.json()) as { result?: PlaceResult[] }
    const p = result?.[0]
    if (p) return { lat: p.latitude, lon: p.longitude, label: label(p.name_1, p.county_unitary || p.region) }
  }
  throw new Error(`We couldn’t find “${q}”. Try a full UK postcode such as SW1A 1AA, or a town name.`)
}

export function currentPosition(): Promise<LatLon> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Your browser can’t share its location. Type a postcode instead.'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => reject(new Error('Location access was blocked. Type a postcode instead.')),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    )
  })
}

export async function reverseGeocode({ lat, lon }: LatLon): Promise<Origin> {
  try {
    const r = await get(`${POSTCODES}/postcodes?lon=${lon}&lat=${lat}&limit=1`)
    const p = r.ok ? ((await r.json()) as { result?: PostcodeResult[] }).result?.[0] : undefined
    return { lat, lon, label: p ? `Near ${p.postcode}` : 'Your location' }
  } catch {
    return { lat, lon, label: 'Your location' }
  }
}

/** Great-circle distance in miles. */
export function distanceMi(a: LatLon, b: LatLon): number {
  const R = 3958.8, rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
