// Each specialty maps to OpenStreetMap tag filters used in an Overpass query, and to Google
// Places text searches: q is the search text, type an optional Places type results must have.
import type { Exclusion, GoogleQuery, Specialty } from '../types'

// See https://wiki.openstreetmap.org/wiki/Key:healthcare and Key:healthcare:speciality
const spec = (id: string, label: string, osm: string[], google: GoogleQuery[], noun = label): Specialty => ({ id, label, osm, google, noun })
const speciality = (s: string) => `["healthcare:speciality"~"${s}",i]`
const q = (text: string, type?: string): GoogleQuery => (type ? { q: text, type } : { q: text })

// Google files physios, skin clinics and the like under "doctor", so GP searches leave them out.
export const NOT_GP: Exclusion = {
  types: ['physiotherapist', 'skin_care_clinic', 'dentist', 'dental_clinic', 'pharmacy', 'drugstore', 'chiropractor', 'spa', 'beauty_salon', 'massage', 'optician', 'veterinary_care'],
  name: /physio|derma|skin|dental|dentist|orthodont|pharmac|chemist|chiropract|osteopath|podiatr|optic|optometr|aesthetic|cosmetic|laser|massage|hearing|\bvet/i,
}

const ANY = spec('any', 'Any type of care', ['[amenity~"^(doctors|dentist|clinic|hospital)$"]', '[healthcare~"^(doctor|dentist|clinic|hospital|physiotherapist|psychotherapist|optometrist|counselling)$"]'],
  [q('GP surgery', 'doctor'), q('dentist', 'dentist'), q('medical clinic')], 'Practice')

export const SPECIALTIES: Specialty[] = [
  ANY,
  { ...spec('gp', 'GP / family doctor', ['[amenity=doctors]', '[healthcare=doctor]'], [q('GP surgery', 'doctor')], 'GP practice'), exclude: NOT_GP },
  spec('dentist', 'Dentist', ['[amenity=dentist]', '[healthcare=dentist]'], [q('dentist', 'dentist')]),
  spec('pharmacy', 'Pharmacy', ['[amenity=pharmacy]', '[healthcare=pharmacy]'], [q('pharmacy', 'pharmacy')]),
  spec('optician', 'Optician / optometrist', ['[healthcare=optometrist]', '[shop=optician]'], [q('optician optometrist')], 'Optician'),
  spec('physio', 'Physiotherapist', ['[healthcare=physiotherapist]'], [q('physiotherapist', 'physiotherapist')]),
  spec('mental', 'Mental health', ['[healthcare=psychotherapist]', '[healthcare=counselling]', speciality('psychiatry|psychology|psychotherapy')], [q('mental health counselling psychotherapy')], 'Mental health service'),
  spec('paediatrics', 'Paediatrician (children)', [speciality('paediatrics|pediatrics')], [q('paediatrician')], 'Paediatric service'),
  spec('dermatology', 'Dermatologist (skin)', [speciality('dermatology')], [q('dermatologist')], 'Dermatology clinic'),
  spec('cardiology', 'Cardiologist (heart)', [speciality('cardiology')], [q('cardiologist')], 'Cardiology clinic'),
  spec('orthopaedics', 'Orthopaedics (bones, joints)', [speciality('orthopaedics|orthopedics|trauma')], [q('orthopaedic clinic')], 'Orthopaedic clinic'),
  spec('gynaecology', 'Gynaecology / maternity', [speciality('gynaecology|gynecology|obstetrics')], [q('gynaecologist')], 'Women’s health clinic'),
  spec('ophthalmology', 'Eye specialist', [speciality('ophthalmology')], [q('ophthalmologist eye clinic')], 'Eye clinic'),
  spec('ent', 'Ear, nose & throat', [speciality('otolaryngology|ent')], [q('ENT ear nose throat clinic')], 'ENT clinic'),
  spec('clinic', 'Clinic / walk-in centre', ['[amenity=clinic]', '[healthcare=clinic]'], [q('medical clinic walk-in centre')], 'Clinic'),
  spec('hospital', 'Hospital', ['[amenity=hospital]', '[healthcare=hospital]'], [q('hospital', 'hospital')]),
]

export const RADII_MI = [1, 2, 5, 10]
