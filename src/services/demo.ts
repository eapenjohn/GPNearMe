// Sample data used when live services can't be reached (offline, or inside a
// sandboxed preview). Every name and address here is invented; phone numbers use
// Ofcom's reserved drama range (01632 960xxx), so none of them belong to anyone.
import type { Origin, Place, Specialty } from '../types'
import { distanceMi } from './geo'

const TOWNS: Record<string, [number, number, string]> = {
  SW1A: [51.5014, -0.1419, 'Westminster'], EC1: [51.5246, -0.1018, 'Clerkenwell'], W1: [51.5145, -0.1445, 'Marylebone'],
  M1: [53.4794, -2.2367, 'Manchester'], B1: [52.4796, -1.9026, 'Birmingham'], LS1: [53.7966, -1.5479, 'Leeds'],
  G1: [55.8609, -4.2509, 'Glasgow'], EH1: [55.9521, -3.1897, 'Edinburgh'], CF10: [51.4789, -3.1786, 'Cardiff'],
  BS1: [51.4545, -2.5935, 'Bristol'], NE1: [54.9715, -1.6127, 'Newcastle'], L1: [53.4027, -2.9821, 'Liverpool'],
}

export function demoOrigin(query: string): Origin {
  const out = query.trim().toUpperCase().replace(/\s+/g, '')
  const key = Object.keys(TOWNS).sort((a, b) => b.length - a.length).find((k) => out.startsWith(k))
  const [lat, lon, town] = TOWNS[key || 'SW1A']
  return { lat, lon, label: key ? `${key} area, ${town} (sample)` : `${town} (sample location)` }
}

const NAMES = {
  nhs: ['Riverside Medical Centre', 'Parkview Surgery', 'Kingsway Health Centre', 'Elm Tree Practice', 'Station Road Surgery', 'Abbey Fields Medical Practice', 'Canal Side Health Centre', 'Orchard Family Practice'],
  private: ['Wellbeck Private Clinic', 'Cavendish Health Partners', 'Lindenhall Medical', 'Ashcombe Private GP', 'Mayfield Consulting Rooms'],
}
const NOUN: Record<string, string> = { gp: '', dentist: 'Dental Care', pharmacy: 'Pharmacy', optician: 'Opticians', physio: 'Physiotherapy', mental: 'Talking Therapies', clinic: 'Clinic', hospital: 'Hospital' }
// Invented names for the sample data only.
const DOCTORS = ['Dr Amara Okafor', 'Dr James Whitfield', 'Dr Priya Raman', 'Dr Tomasz Nowak', 'Dr Hannah Clarke', 'Dr Imran Siddiqui', 'Dr Sofia Marques', 'Dr Owen Price', 'Dr Grace Liu', 'Dr Callum Reid', 'Dr Fatima Begum', 'Dr Elena Rossi']
const STREETS = ['High Street', 'Church Lane', 'Victoria Road', 'Mill Lane', 'Queens Avenue', 'Market Place', 'Green Lane', 'Park Road']
const HOURS = ['Mo-Fr 08:00-18:30', 'Mo-Fr 08:00-18:30; Sa 09:00-12:00', 'Mo-Fr 09:00-17:00', 'Mo-Su 08:00-22:00', '24/7']

function rng(seed: string): () => number {
  let s = 0
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

export function demoPlaces(spec: Specialty, origin: Origin, radiusMi: number): Place[] {
  const rand = rng(spec.id + origin.label)
  const count = 9 + Math.floor(rand() * 6)
  return Array.from({ length: count }, (_, i): Place => {
    const isPrivate = rand() < 0.35
    const pool = NAMES[isPrivate ? 'private' : 'nhs']
    const base = pool[Math.floor(rand() * pool.length)].replace(/ (Medical Centre|Surgery|Health Centre|Practice|Medical Practice|Family Practice|Clinic|GP|Health Partners|Medical|Consulting Rooms)$/, '')
    const noun = NOUN[spec.id] ?? spec.noun
    const name = spec.id === 'gp' ? pool[Math.floor(rand() * pool.length)] : `${base} ${noun}`
    const r = Math.sqrt(rand()) * radiusMi * 0.95, a = rand() * Math.PI * 2
    const lat = origin.lat + (r / 69) * Math.cos(a)
    const lon = origin.lon + (r / (69 * Math.cos((origin.lat * Math.PI) / 180))) * Math.sin(a)
    return {
      id: `demo/${spec.id}/${i}`,
      name: i > 0 && rand() < 0.2 ? `${name} (Branch)` : name,
      lat, lon,
      distanceMi: distanceMi(origin, { lat, lon }),
      address: `${1 + Math.floor(rand() * 180)} ${STREETS[Math.floor(rand() * STREETS.length)]}, Sample Town`,
      phone: `01632 960${String(100 + Math.floor(rand() * 899))}`,
      website: '',
      hours: HOURS[Math.floor(rand() * HOURS.length)],
      speciality: ['gp', 'dentist', 'pharmacy', 'optician', 'physio', 'clinic', 'hospital'].includes(spec.id) ? '' : spec.label.replace(/ \(.*\)/, '').toLowerCase(),
      wheelchair: rand() < 0.6 ? 'yes' : '',
      description: '',
      ods: '',
      operator: '',
      price: isPrivate ? `\u00a3${[59, 69, 75, 79, 89, 95, 120][Math.floor(rand() * 7)]} for 15 min` : '',
      // invented sample rating, labelled as such wherever it is shown
      rating: rand() < 0.85 ? { stars: Math.round((2.6 + rand() * 2.4) * 10) / 10, count: 2 + Math.floor(rand() ** 2 * 300), source: 'sample' as const } : null,
      doctors: [...new Set(Array.from({ length: 1 + Math.floor(rand() * 3) }, () => DOCTORS[Math.floor(rand() * DOCTORS.length)]))],
      sector: isPrivate ? 'private' : spec.id === 'gp' && rand() < 0.5 ? 'likely-nhs' : 'nhs',
      osmUrl: '',
      demo: true,
    }
  })
}
