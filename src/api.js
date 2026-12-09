// Live data: postcodes.io (UK postcodes, free, no key) and OpenStreetMap via the
// Overpass API (free, no key). Both allow browser requests (CORS).
const POSTCODES = 'https://api.postcodes.io'
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter', // slower, but often up when others are busy
]
const MI = 1609.344

export class NetworkError extends Error {
  constructor() {
    super('Live data could not be reached')
  }
}

async function get(url, opts) {
  try {
    return await fetch(url, opts)
  } catch {
    throw new NetworkError()
  }
}

export async function geocode(query) {
  const q = query.trim()
  if (!q) throw new Error('Enter a postcode or town to search.')
  const compact = encodeURIComponent(q.replace(/\s+/g, ''))

  let r = await get(`${POSTCODES}/postcodes/${compact}`)
  if (r.ok) {
    const { result: p } = await r.json()
    return { lat: p.latitude, lon: p.longitude, label: [p.postcode, p.admin_district].filter(Boolean).join(', ') }
  }
  r = await get(`${POSTCODES}/outcodes/${compact}`)
  if (r.ok) {
    const { result: p } = await r.json()
    if (p.latitude != null) return { lat: p.latitude, lon: p.longitude, label: [p.outcode, p.admin_district?.[0]].filter(Boolean).join(', ') }
  }
  r = await get(`${POSTCODES}/places?q=${encodeURIComponent(q)}&limit=1`)
  if (r.ok) {
    const { result } = await r.json()
    const p = result?.[0]
    if (p) return { lat: p.latitude, lon: p.longitude, label: [p.name_1, p.county_unitary || p.region].filter(Boolean).join(', ') }
  }
  throw new Error(`We couldn’t find “${q}”. Try a full UK postcode such as SW1A 1AA, or a town name.`)
}

export function currentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Your browser can’t share its location. Type a postcode instead.'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => reject(new Error('Location access was blocked. Type a postcode instead.')),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    )
  })
}

export async function reverseGeocode({ lat, lon }) {
  try {
    const r = await get(`${POSTCODES}/postcodes?lon=${lon}&lat=${lat}&limit=1`)
    const p = r.ok ? (await r.json()).result?.[0] : null
    return { lat, lon, label: p ? `Near ${p.postcode}` : 'Your location' }
  } catch {
    return { lat, lon, label: 'Your location' }
  }
}

// Letters, digits, spaces and hyphens pass through; anything else becomes '.' (any character),
// which keeps the Overpass regex safe without escaping rules.
const safeName = (s) => s.trim().replace(/^dr\.?\s+/i, '').replace(/[^\p{L}\p{N} -]/gu, '.')
const NAME_KEYS = 'name|operator|brand|official_name|alt_name|doctor|healthcare:doctor'

export async function findPlaces(spec, origin, radiusMi, name = '') {
  const m = Math.round(radiusMi * MI)
  const byName = safeName(name) ? `[~"^(${NAME_KEYS})$"~"${safeName(name)}",i]` : ''
  const parts = spec.osm.map((f) => `nwr${f}${byName}(around:${m},${origin.lat},${origin.lon});`).join('')
  const body = 'data=' + encodeURIComponent(`[out:json][timeout:25];(${parts});out center tags 300;`)
  let networkFailures = 0
  for (const url of OVERPASS) {
    try {
      const r = await get(url, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })
      if (!r.ok) continue
      const { elements = [] } = await r.json()
      return dedupe(elements.map((el) => normalize(el, spec, origin)).filter(Boolean))
    } catch (e) {
      if (e instanceof NetworkError) networkFailures++
    }
  }
  if (networkFailures === OVERPASS.length) throw new NetworkError()
  throw new Error('The map data service is busy. Please try again in a minute.')
}

const PRIVATE = /\b(private|bupa|spire|nuffield|hca|circle health|ramsay|kims|london clinic|harley street|top doctors|babylon|doctorcare|medicspot|optegra|specsavers|boots|vision express|mydentist|bupa dental|portman)\b/

export function classify(tags, specId) {
  const text = [tags.name, tags.operator, tags.brand, tags['operator:type'], tags['healthcare:funding'], tags.fee]
    .filter(Boolean).join(' ').toLowerCase()
  const opType = (tags['operator:type'] || '').toLowerCase()
  if (/\bnhs\b/.test(text) || /public|government/.test(opType)) return 'nhs'
  if (opType === 'private' || PRIVATE.test(text)) return 'private'
  if (specId === 'gp') return 'likely-nhs' // almost every UK GP practice is NHS-contracted
  return 'unknown'
}

function normalize(el, spec, origin) {
  const t = el.tags || {}
  const lat = el.lat ?? el.center?.lat
  const lon = el.lon ?? el.center?.lon
  if (lat == null) return null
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
  }
}

function dedupe(list) {
  const seen = new Set()
  return list.filter((p) => {
    const k = `${p.name.toLowerCase()}|${p.lat.toFixed(3)}|${p.lon.toFixed(3)}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

export function distanceMi(a, b) {
  const R = 3958.8, rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
