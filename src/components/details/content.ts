// Text and links for the details dialog.
import type { Place, Sector, Specialty } from '../../types'

export interface Portal {
  name: string
  what: string
  url: string
  /** true when the link opens the exact page, not a best-match search */
  direct?: boolean
}

// Review sites have no free, keyless APIs, so each link opens that site's page for the
// practice or doctor. Where the address can be built (nhs.uk from an ODS code, Google Maps
// from name and address) it is used directly. Otherwise the link goes through DuckDuckGo's
// "\" shortcut, which jumps straight to the top matching page on that site.
export const jump = (site: string, q: string) => `https://duckduckgo.com/?q=${encodeURIComponent(`\\ site:${site} ${q}`)}`

export function portals(place: Place, doctor?: string): Portal[] {
  const who = doctor || place.name
  // town only (address is "street, town, postcode"): street numbers make site searches too narrow
  const parts = place.address.split(', ')
  const area = parts.length > 1 ? parts[1] : ''
  const list: Portal[] = [
    { name: 'Google reviews', what: 'Star ratings and patient comments on Google Maps', url: place.googleUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.address}`)}`, direct: true },
    place.ods
      ? { name: 'NHS website', what: 'Ratings and reviews on the practice’s nhs.uk page', url: `https://www.nhs.uk/services/a/a/${encodeURIComponent(place.ods)}/ratings-and-reviews`, direct: true }
      : { name: 'NHS website', what: 'Ratings and reviews for NHS GP surgeries, dentists and hospitals', url: jump('nhs.uk/services', `"${place.name}" ${area} ratings and reviews`) },
    { name: 'Care Quality Commission', what: 'Official inspection rating (England): Outstanding to Inadequate', url: jump('cqc.org.uk/location', `"${place.name}" ${area}`) },
    { name: 'Doctify', what: 'Verified patient reviews, mostly private doctors and clinics', url: jump('doctify.com', `"${who}" ${area}`) },
    { name: 'iWantGreatCare', what: 'Reviews of individual doctors, nurses and services', url: jump('iwantgreatcare.org', `"${who}" ${area}`) },
  ]
  if (place.sector === 'private') list.push({ name: 'Trustpilot', what: 'Customer reviews, common for private clinic groups', url: jump('trustpilot.com/review', `"${place.name}"`) })
  if (doctor) list.push({ name: 'GMC medical register', what: 'Check the doctor is registered and licensed to practise in the UK', url: 'https://www.gmc-uk.org/registration-and-licensing/the-medical-register', direct: true })
  return list
}

const SECTOR: Record<Sector, string> = { nhs: 'an NHS', 'likely-nhs': 'a (most likely NHS)', private: 'a private', unknown: 'a' }

/** A plain-English paragraph about the practice, or the doctor at it. */
export function describe(place: Place, spec: Specialty, doctor?: string): string {
  const noun = /^[A-Z]{2}/.test(spec.noun) ? spec.noun : spec.noun.toLowerCase()
  const kind = place.speciality ? `${place.speciality} service` : noun
  const s: string[] = []
  if (doctor) s.push(`${doctor} is listed at ${place.name}, ${SECTOR[place.sector]} ${kind}.`)
  else s.push(`${place.name} is ${SECTOR[place.sector]} ${kind}${place.address ? ` at ${place.address}` : ''}.`)
  s.push(`It is ${place.distanceMi.toFixed(1)} miles from your search location.`)
  if (place.description) s.push(place.description)
  if (place.hours) s.push(`Opening hours: ${place.hours}.`)
  if (place.wheelchair === 'yes') s.push('The entrance is listed as step-free.')
  if (!doctor && place.doctors.length) s.push(`Doctors listed here: ${place.doctors.join(', ')}.`)
  if (place.sector === 'likely-nhs') s.push('Nearly all UK GP practices are NHS-funded, but this listing does not say so directly.')
  return s.join(' ')
}

// Invented sample reviews, shown only with sample data. They name no real review site: the app
// never shows review text from Google, nhs.uk or other sites, only links to them (see portals()).
const LINES: [number, string][] = [
  [5, 'Easy to get an appointment and the receptionist was very helpful.'],
  [4, 'Thorough and kind, though I waited 20 minutes past my slot.'],
  [5, 'Listened properly and explained everything clearly.'],
  [3, 'Good care once seen, but the phone line is always busy in the morning.'],
  [4, 'Clean, calm waiting room and a quick referral.'],
  [2, 'Hard to book online and the follow-up call never came.'],
]

export interface SampleReview { label: string; stars: number; text: string }

export function sampleReviews(seedText: string): SampleReview[] {
  let s = 0
  for (const c of seedText) s = (s * 31 + c.charCodeAt(0)) >>> 0
  const pick = (n: number) => (s = (s * 1664525 + 1013904223) >>> 0) % n
  const pool = [...LINES]
  return [1, 2, 3].map((n) => {
    const [stars, text] = pool.splice(pick(pool.length), 1)[0]
    return { label: `Sample review ${n}`, stars, text }
  })
}

// Other places in the loaded results linked to this doctor or practice:
// - a doctor: every listing that names the same doctor;
// - a practice: listings with the same operator/brand, or the same name less "(Branch)" etc.
export const baseName = (n: string) =>
  n.toLowerCase().replace(/\s*\((branch|site|annex)[^)]*\)\s*$/, '').replace(/\s+(branch|site)$/, '').trim()

export function relatedClinics(place: Place, doctor: string | undefined, all: Place[]): Place[] {
  if (doctor) return all.filter((p) => p.doctors.includes(doctor))
  const op = place.operator.toLowerCase()
  return all.filter((p) => p.id !== place.id && ((op && p.operator.toLowerCase() === op) || baseName(p.name) === baseName(place.name)))
}
