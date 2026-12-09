// Practice listings from OpenStreetMap via the Overpass API (free, no key, allows browser requests).
import type { Origin, OsmTags, Place, Sector, Specialty } from '../types'
import { distanceMi, METRES_PER_MILE } from './geo'
import { get, NetworkError } from './http'

export const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter', // slower, but often up when others are busy
]

interface OsmElement {
  type: string
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: OsmTags
}

// Letters, digits, spaces and hyphens pass through; anything else becomes '.' (any character),
// which keeps the Overpass regex safe without escaping rules.
export const safeName = (s: string) => s.trim().replace(/^dr\.?\s+/i, '').replace(/[^\p{L}\p{N} -]/gu, '.')
const NAME_KEYS = 'name|operator|brand|official_name|alt_name|doctor|healthcare:doctor'

export function buildQuery(spec: Specialty, origin: Origin, radiusMi: number, name = ''): string {
  const m = Math.round(radiusMi * METRES_PER_MILE)
  const byName = safeName(name) ? `[~"^(${NAME_KEYS})$"~"${safeName(name)}",i]` : ''
  const parts = spec.osm.map((f) => `nwr${f}${byName}(around:${m},${origin.lat},${origin.lon});`).join('')
  return `[out:json][timeout:25];(${parts});out center tags 300;`
}

/** Tries each Overpass server in turn; a server that errors or sends non-JSON is skipped. */
export async function findPlaces(spec: Specialty, origin: Origin, radiusMi: number, name = ''): Promise<Place[]> {
  const body = 'data=' + encodeURIComponent(buildQuery(spec, origin, radiusMi, name))
  let networkFailures = 0
  for (const url of OVERPASS) {
    try {
      const r = await get(url, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })
      if (!r.ok) continue
      const { elements = [] } = (await r.json()) as { elements?: OsmElement[] }
      return dedupe(elements.map((el) => normalize(el, spec, origin)).filter((p): p is Place => p !== null && !isExcluded(spec, p.name)))
    } catch (e) {
      if (e instanceof NetworkError) networkFailures++
    }
  }
  if (networkFailures === OVERPASS.length) throw new NetworkError()
  throw new Error('The map data service is busy. Please try again in a minute.')
}

/** True when a specialty's exclusion rules leave this place out of the results. */
export function isExcluded(spec: Specialty, name: string, types: string[] = []): boolean {
  const ex = spec.exclude
  return Boolean(ex && (types.some((t) => ex.types.includes(t)) || ex.name.test(name)))
}

// Names that read as a GP surgery or a named GP. Only these are assumed to be NHS.
const GP_NAME = /\b(surgery|practice|medical (centre|center|group)|health (centre|center))\b|^dr\.?\s/i

const PRIVATE = /\b(private|bupa|spire|nuffield|hca|circle health|ramsay|kims|london clinic|harley street|top doctors|babylon|doctorcare|medicspot|optegra|specsavers|boots|vision express|mydentist|bupa dental|portman)\b/

/** NHS or private, from what the listing says about itself. */
export function classify(tags: OsmTags, specId: string): Sector {
  const text = [tags.name, tags.operator, tags.brand, tags['operator:type'], tags['healthcare:funding'], tags.fee]
    .filter(Boolean).join(' ').toLowerCase()
  const opType = (tags['operator:type'] || '').toLowerCase()
  if (/\bnhs\b/.test(text) || /public|government/.test(opType)) return 'nhs'
  if (opType === 'private' || PRIVATE.test(text)) return 'private'
  // Almost every UK GP surgery is NHS-contracted, so one with no other information is "likely NHS".
  if ((specId === 'gp' || specId === 'any') && GP_NAME.test(tags.name || '')) return 'likely-nhs'
  return 'unknown'
}

export function normalize(el: OsmElement, spec: Specialty, origin: Origin): Place | null {
  const t = el.tags || {}
  const lat = el.lat ?? el.center?.lat
  const lon = el.lon ?? el.center?.lon
  if (lat == null || lon == null) return null
  const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ')
  return {
    id: `${el.type}/${el.id}`,
    name: t.name || t.operator || `Unnamed ${spec.noun.toLowerCase()}`,
    lat, lon,
    distanceMi: distanceMi(origin, { lat, lon }),
    address: [street || t['addr:place'], t['addr:city'] || t['addr:town'], t['addr:postcode']].filter(Boolean).join(', '),
    phone: t.phone || t['contact:phone'] || '',
    website: t.website || t['contact:website'] || t.url || '',
    hours: t.opening_hours || '',
    speciality: (t['healthcare:speciality'] || '').replace(/;/g, ', ').replace(/_/g, ' '),
    wheelchair: t.wheelchair || '',
    description: t.description || '',
    operator: t.operator || t.brand || '',
    // A price only when the OpenStreetMap listing states one (charge=* or fee=* with an amount)
    price: [t['charge:consultation'], t.charge, t.fee].find((v) => v && /\d/.test(v)) || '',
    // NHS ODS code (e.g. M83100) when the OpenStreetMap listing has one: gives a direct nhs.uk page
    ods: t['ref:GB:nhs'] || t['ref:nhs'] || '',
    doctors: [t.doctor, t['healthcare:doctor']].filter(Boolean).join(';').split(';').map((d) => d.trim()).filter(Boolean),
    sector: classify(t, spec.id),
    osmUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
    source: 'osm',
  }
}

/** Drops listings with the same name at (almost) the same spot, e.g. a node and a building outline. */
export function dedupe(list: Place[]): Place[] {
  const seen = new Set<string>()
  return list.filter((p) => {
    const k = `${p.name.toLowerCase()}|${p.lat.toFixed(3)}|${p.lon.toFixed(3)}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}
