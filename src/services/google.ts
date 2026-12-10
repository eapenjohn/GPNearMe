// Practice listings from the Google Places API (New), Text Search. Used when
// VITE_GOOGLE_PLACES_KEY is set; otherwise (or if Google fails) the app uses OpenStreetMap.
// Only the fields the app shows are requested, to keep the per-search cost down.
//
// Storage rule (Google Maps Platform terms): Places content (names, addresses, phones, hours,
// ratings) is held in memory for the current page only. Never write it to localStorage, IndexedDB,
// a file or a server. Place IDs are the exception and may be kept; if favourites, alerts or a backend
// are added, store only place IDs and fetch the details again when needed. Show the "Google Maps"
// attribution (components/Attribution.tsx) wherever this data appears, and never show Google review text.
import type { LatLon, Origin, Place, Specialty } from '../types'
import { distanceMi, METRES_PER_MILE } from './geo'
import { classify, isExcluded } from './osm'

export const googleKey = (): string => import.meta.env.VITE_GOOGLE_PLACES_KEY || ''
export const hasGoogleKey = (): boolean => Boolean(googleKey())

export const SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText'
export const FIELDS = [
  'places.id', 'places.displayName', 'places.formattedAddress', 'places.location', 'places.types',
  'places.nationalPhoneNumber', 'places.websiteUri', 'places.regularOpeningHours.weekdayDescriptions',
  'places.rating', 'places.userRatingCount', 'places.googleMapsUri', 'places.businessStatus',
  'places.accessibilityOptions.wheelchairAccessibleEntrance', 'nextPageToken',
].join(',')
export const MAX_PAGES = 3 // 20 results a page; each page is one billed request

export class GoogleError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GoogleError'
  }
}

/** The subset of a Places API (New) place that FIELDS asks for. */
export interface GooglePlace {
  id: string
  displayName?: { text: string }
  formattedAddress?: string
  location?: { latitude: number; longitude: number }
  types?: string[]
  nationalPhoneNumber?: string
  websiteUri?: string
  regularOpeningHours?: { weekdayDescriptions?: string[] }
  rating?: number
  userRatingCount?: number
  googleMapsUri?: string
  businessStatus?: string
  accessibilityOptions?: { wheelchairAccessibleEntrance?: boolean }
}

interface SearchBody {
  textQuery: string
  includedType?: string
  locationRestriction: ReturnType<typeof box>
  regionCode: string
  languageCode: string
  pageSize: number
  pageToken?: string
}

/** The bounding box of the search circle; results outside the circle are dropped afterwards. */
export function box({ lat, lon }: LatLon, radiusMi: number) {
  const m = radiusMi * METRES_PER_MILE
  const dLat = m / 111320
  const dLon = m / (111320 * Math.cos((lat * Math.PI) / 180))
  return { rectangle: { low: { latitude: lat - dLat, longitude: lon - dLon }, high: { latitude: lat + dLat, longitude: lon + dLon } } }
}

async function textSearch(body: SearchBody): Promise<GooglePlace[]> {
  const out: GooglePlace[] = []
  let pageToken: string | undefined
  for (let page = 0; page < MAX_PAGES; page++) {
    let r: Response
    try {
      r = await fetch(SEARCH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': googleKey(), 'X-Goog-FieldMask': FIELDS },
        body: JSON.stringify(pageToken ? { ...body, pageToken } : body),
      })
    } catch {
      throw new GoogleError('Google Places could not be reached')
    }
    if (!r.ok) throw new GoogleError(`Google Places returned ${r.status}`)
    const json = (await r.json()) as { places?: GooglePlace[]; nextPageToken?: string }
    out.push(...(json.places || []))
    pageToken = json.nextPageToken
    if (!pageToken) break
  }
  return out
}

const DAY: Record<string, string> = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' }

/** ["Monday: 8:00 AM – 6:30 PM", ...] -> "Mon–Fri 8:00 AM – 6:30 PM; Sat–Sun Closed" */
export function compactHours(lines: string[] = []): string {
  const groups: { from: string; to: string; when: string }[] = []
  for (const l of lines) {
    const i = l.indexOf(': ')
    const day = DAY[l.slice(0, i)] || l.slice(0, i)
    const when = l.slice(i + 2).replace(/ | /g, ' ')
    const g = groups[groups.length - 1]
    if (g && g.when === when) g.to = day
    else groups.push({ from: day, to: day, when })
  }
  return groups.map((g) => `${g.from}${g.to !== g.from ? `–${g.to}` : ''} ${g.when}`).join('; ')
}

export function normalize(g: GooglePlace, spec: Specialty, origin: Origin): Place | null {
  const lat = g.location?.latitude, lon = g.location?.longitude
  if (lat == null || lon == null) return null
  const name = g.displayName?.text || `Unnamed ${spec.noun.toLowerCase()}`
  return {
    id: `google/${g.id}`,
    name,
    lat, lon,
    distanceMi: distanceMi(origin, { lat, lon }),
    address: (g.formattedAddress || '').replace(/, (UK|United Kingdom)$/, ''),
    phone: g.nationalPhoneNumber || '',
    website: g.websiteUri || '',
    hours: compactHours(g.regularOpeningHours?.weekdayDescriptions),
    speciality: '',
    wheelchair: g.accessibilityOptions?.wheelchairAccessibleEntrance ? 'yes' : '',
    description: '',
    operator: '',
    price: '',
    ods: '',
    doctors: [],
    sector: classify({ name }, spec.id),
    rating: g.rating ? { stars: g.rating, count: g.userRatingCount || 0, source: 'google', url: g.googleMapsUri || '' } : null,
    googleUrl: g.googleMapsUri || '',
    osmUrl: '',
    source: 'google',
  }
}

/** Runs the specialty's Google searches inside the radius; throws GoogleError on any failure. */
export async function findPlacesGoogle(spec: Specialty, origin: Origin, radiusMi: number, name = ''): Promise<Place[]> {
  const who = name.trim()
  const searches = spec.google.map(({ q, type }) => textSearch({
    textQuery: who ? `${who} ${q}` : q,
    ...(type && !who ? { includedType: type } : {}),
    locationRestriction: box(origin, radiusMi),
    regionCode: 'GB',
    languageCode: 'en-GB',
    pageSize: 20,
  }))
  const seen = new Set<string>()
  return (await Promise.all(searches)).flat()
    .filter((g) => {
      if (g.businessStatus === 'CLOSED_PERMANENTLY' || seen.has(g.id)) return false
      if (isExcluded(spec, g.displayName?.text || '', g.types)) return false
      seen.add(g.id)
      return true
    })
    .map((g) => normalize(g, spec, origin))
    .filter((p): p is Place => p !== null && p.distanceMi <= radiusMi)
}

// Adds what only OpenStreetMap knows (NHS code, operator, named doctors, speciality, NHS or
// private status) to the Google listing for the same practice: a shared name word within 250 m,
// or an unnamed match within 40 m.
const STOP = new Set(['the', 'surgery', 'practice', 'medical', 'centre', 'center', 'health', 'clinic', 'group', 'and', 'family', 'dental', 'pharmacy', 'ltd', 'limited'])
export const nameWords = (s: string) =>
  new Set(s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))

export function mergeOsm(google: Place[], osm: Place[]): Place[] {
  const used = new Set<string>()
  return google.map((g) => {
    const gw = nameWords(g.name)
    let best: Place | null = null, bestD = Infinity
    for (const o of osm) {
      if (used.has(o.id)) continue
      const d = distanceMi(g, o) * METRES_PER_MILE
      const shared = [...nameWords(o.name)].some((w) => gw.has(w))
      if (((shared || g.name.toLowerCase() === o.name.toLowerCase()) && d < 250) || (d < 40 && !gw.size)) {
        if (d < bestD) { best = o; bestD = d }
      }
    }
    if (!best) return g
    used.add(best.id)
    return {
      ...g,
      phone: g.phone || best.phone,
      website: g.website || best.website,
      hours: g.hours || best.hours,
      address: g.address || best.address,
      speciality: best.speciality,
      wheelchair: g.wheelchair || best.wheelchair,
      description: best.description,
      operator: best.operator,
      price: best.price,
      ods: best.ods,
      doctors: [...new Set([...g.doctors, ...best.doctors])],
      // OpenStreetMap's tags say more about NHS or private than a name does
      sector: best.sector === 'nhs' || best.sector === 'private' ? best.sector : g.sector,
      osmUrl: best.osmUrl,
    }
  })
}
