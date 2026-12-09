// Practice listings from the Google Places API (New), Text Search. Used when
// VITE_GOOGLE_PLACES_KEY is set; otherwise (or if Google fails) the app uses OpenStreetMap.
// Only the fields the app shows are requested, to keep the per-search cost down.
import { classify, distanceMi } from './api.js'

const KEY = import.meta.env.VITE_GOOGLE_PLACES_KEY
export const hasGoogleKey = Boolean(KEY)

const URL = 'https://places.googleapis.com/v1/places:searchText'
const FIELDS = [
  'places.id', 'places.displayName', 'places.formattedAddress', 'places.location', 'places.types',
  'places.nationalPhoneNumber', 'places.websiteUri', 'places.regularOpeningHours.weekdayDescriptions',
  'places.rating', 'places.userRatingCount', 'places.googleMapsUri', 'places.businessStatus',
  'places.accessibilityOptions.wheelchairAccessibleEntrance', 'nextPageToken',
].join(',')
const MAX_PAGES = 3 // 20 results a page; each page is one billed request
const MI = 1609.344

export class GoogleError extends Error {}

// The bounding box of the search circle; results outside the circle are dropped afterwards.
function box({ lat, lon }, radiusMi) {
  const m = radiusMi * MI
  const dLat = m / 111320
  const dLon = m / (111320 * Math.cos((lat * Math.PI) / 180))
  return { rectangle: { low: { latitude: lat - dLat, longitude: lon - dLon }, high: { latitude: lat + dLat, longitude: lon + dLon } } }
}

async function textSearch(body) {
  const out = []
  let pageToken
  for (let page = 0; page < MAX_PAGES; page++) {
    let r
    try {
      r = await fetch(URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': FIELDS },
        body: JSON.stringify(pageToken ? { ...body, pageToken } : body),
      })
    } catch {
      throw new GoogleError('Google Places could not be reached')
    }
    if (!r.ok) throw new GoogleError(`Google Places returned ${r.status}`)
    const json = await r.json()
    out.push(...(json.places || []))
    pageToken = json.nextPageToken
    if (!pageToken) break
  }
  return out
}

const DAY = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' }

// ["Monday: 8:00 AM – 6:30 PM", ...] -> "Mon–Fri 8:00 AM – 6:30 PM; Sat–Sun Closed"
export function compactHours(lines = []) {
  const days = lines.map((l) => {
    const i = l.indexOf(': ')
    return { day: DAY[l.slice(0, i)] || l.slice(0, i), when: l.slice(i + 2).replace(/ | /g, ' ') }
  })
  const groups = []
  for (const d of days) {
    const g = groups[groups.length - 1]
    if (g && g.when === d.when) g.to = d.day
    else groups.push({ from: d.day, to: d.day, when: d.when })
  }
  return groups.map((g) => `${g.from}${g.to !== g.from ? `–${g.to}` : ''} ${g.when}`).join('; ')
}

function normalize(g, spec, origin) {
  const lat = g.location?.latitude, lon = g.location?.longitude
  if (lat == null) return null
  const name = g.displayName?.text || `Unnamed ${spec.noun.toLowerCase()}`
  return {
    id: `google/${g.id}`,
    name,
    lat, lon,
    distanceMi: distanceMi(origin, { lat, lon }),
    address: (g.formattedAddress || '').replace(/, UK$|, United Kingdom$/, ''),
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

export async function findPlacesGoogle(spec, origin, radiusMi, name = '') {
  const who = name.trim()
  const searches = spec.google.map(({ q, type }) => textSearch({
    textQuery: who ? `${who} ${q}` : q,
    ...(type && !who ? { includedType: type } : {}),
    locationRestriction: box(origin, radiusMi),
    regionCode: 'GB',
    languageCode: 'en-GB',
    pageSize: 20,
  }))
  const seen = new Set()
  return (await Promise.all(searches)).flat()
    .filter((g) => g.businessStatus !== 'CLOSED_PERMANENTLY' && !seen.has(g.id) && seen.add(g.id))
    .map((g) => normalize(g, spec, origin))
    .filter((p) => p && p.distanceMi <= radiusMi)
}

// Adds what only OpenStreetMap knows (NHS code, operator, named doctors, speciality, NHS or
// private status) to the Google listing for the same practice: same name within 250 m, or any
// listing within 40 m whose name shares a word.
const STOP = new Set(['the', 'surgery', 'practice', 'medical', 'centre', 'center', 'health', 'clinic', 'group', 'and', 'family', 'dental', 'pharmacy', 'ltd', 'limited'])
const words = (s) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))

export function mergeOsm(google, osm) {
  const used = new Set()
  return google.map((g) => {
    const gw = words(g.name)
    let best = null, bestD = Infinity
    for (const o of osm) {
      if (used.has(o.id)) continue
      const d = distanceMi(g, o) * MI
      const shared = [...words(o.name)].some((w) => gw.has(w))
      const sameName = g.name.toLowerCase() === o.name.toLowerCase()
      if ((sameName && d < 250) || (shared && d < 250) || (d < 40 && (shared || !gw.size))) {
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
      doctors: best.doctors,
      // OpenStreetMap's tags say more about NHS or private than a name does
      sector: best.sector === 'nhs' || best.sector === 'private' ? best.sector : g.sector,
      osmUrl: best.osmUrl,
    }
  })
}
