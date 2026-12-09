// Folds individual doctors' listings (Google lists many GPs on their own, e.g.
// "Dr L Chivers - the Loddon Vale Practice") into the clinic they work at, so results read
// clinic by clinic with each clinic's doctors underneath.
import type { Place } from '../types'
import { distanceMi, METRES_PER_MILE } from '../services/geo'
import { classify } from '../services/osm'

const DOCTOR = /^dr\.?\s/i
const PRACTICE_WORD = /\b(surgery|practice|medical (centre|center|group)|health (centre|center)|clinic)\b/i
const NEAR_METRES = 60
const STOP = new Set(['the', 'surgery', 'practice', 'medical', 'centre', 'center', 'health', 'clinic', 'group', 'and', 'family', 'ltd', 'limited', 'road', 'site'])

export const isDoctorListing = (p: Place) => DOCTOR.test(p.name)

export const clinicWords = (s: string) =>
  new Set(s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))

/** "Dr L Chivers - the Loddon Vale Practice" -> { doctor: "Dr L Chivers", practice: "the Loddon Vale Practice" } */
export function splitDoctor(p: Place): { doctor: string; practice: string } {
  const [doctor, ...rest] = p.name.split(/\s+[-–—|,]\s+/)
  let practice = rest.join(' - ').trim()
  // No practice in the name: the first part of the address is often the practice, e.g. "Green Road Surgery, 224 ..."
  const first = p.address.split(', ')[0] || ''
  if (!practice && PRACTICE_WORD.test(first) && !/\d/.test(first)) practice = first
  return { doctor: doctor.trim(), practice }
}

const digits = (s: string) => s.replace(/\D/g, '').replace(/^44/, '0')
const metres = (a: Place, b: Place) => distanceMi(a, b) * METRES_PER_MILE

/**
 * The best clinic for a doctor: one named in their listing, then one sharing their phone, then
 * (only when no practice is named) one in the same building.
 */
export function findClinic(doc: Place, practice: string, clinics: Place[]): Place | null {
  const nearest = (list: Place[]) => list.sort((a, b) => metres(doc, a) - metres(doc, b))[0] ?? null
  const words = clinicWords(practice)
  const byName = words.size ? clinics.filter((c) => [...clinicWords(c.name)].some((w) => words.has(w)) && metres(doc, c) < 1000) : []
  if (byName.length) return nearest(byName)
  const phone = digits(doc.phone)
  const byPhone = phone ? clinics.filter((c) => digits(c.phone) === phone) : []
  if (byPhone.length) return nearest(byPhone)
  // Separate practices often share a health centre, so being close only counts when the
  // listing names no practice.
  if (words.size) return null
  return nearest(clinics.filter((c) => metres(doc, c) < NEAR_METRES))
}

const uniq = (list: string[]) => [...new Set(list)]

/**
 * Groups results by clinic. Each doctor listing is added to its clinic's `doctors` (with its own
 * rating in `doctorRatings`). Doctors naming a practice that isn't in the results are grouped
 * under a new card for that practice; any other doctor keeps a card of their own.
 */
export function groupByClinic(places: Place[], specId: string): Place[] {
  const clinics = places.filter((p) => !isDoctorListing(p)).map((p) => ({ ...p, doctors: [...p.doctors], doctorRatings: { ...p.doctorRatings } }))
  const extra: Place[] = []

  for (const doc of places.filter(isDoctorListing)) {
    const { doctor, practice } = splitDoctor(doc)
    const clinic = findClinic(doc, practice, [...clinics, ...extra])
    if (clinic) {
      clinic.doctors = uniq([...clinic.doctors, doctor, ...doc.doctors])
      if (doc.rating) clinic.doctorRatings = { ...clinic.doctorRatings, [doctor]: doc.rating }
      clinic.phone ||= doc.phone
      clinic.website ||= doc.website
      clinic.hours ||= doc.hours
      continue
    }
    if (practice) {
      // A practice with no listing of its own: build its card from this doctor's listing.
      extra.push({
        ...doc,
        id: `clinic/${doc.id}`,
        name: practice.replace(/^the\s/i, (t) => t[0].toUpperCase() + t.slice(1)),
        doctors: uniq([doctor, ...doc.doctors]),
        doctorRatings: doc.rating ? { [doctor]: doc.rating } : {},
        rating: null,
        sector: classify({ name: practice }, specId),
      })
      continue
    }
    extra.push(doc)
  }
  return [...clinics, ...extra]
}
