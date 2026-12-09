import { describe, expect, it } from 'vitest'
import { findClinic, groupByClinic, isDoctorListing, splitDoctor } from './clinics'
import { makePlace } from '../test/fixtures'
import type { Rating } from '../types'

const at = (lat: number, lon = -0.9) => ({ lat, lon })
const r = (stars: number, count: number): Rating => ({ stars, count, source: 'google' })

describe('splitDoctor', () => {
  it('splits "Dr X - Practice" names', () => {
    expect(splitDoctor(makePlace({ name: 'Dr L Chivers - the Loddon Vale Practice' }))).toEqual({ doctor: 'Dr L Chivers', practice: 'the Loddon Vale Practice' })
  })
  it('takes the practice from the address when the name has none', () => {
    expect(splitDoctor(makePlace({ name: 'Dr A Hussain', address: 'Green Road Surgery, 224 Wokingham Rd' })).practice).toBe('Green Road Surgery')
    expect(splitDoctor(makePlace({ name: 'Dr K Patel', address: '6 Hurricane Way, Woodley' })).practice).toBe('')
  })
  it('spots doctor listings', () => {
    expect(isDoctorListing(makePlace({ name: 'Dr. R Perry' }))).toBe(true)
    expect(isDoctorListing(makePlace({ name: 'Drayton Surgery' }))).toBe(false)
  })
})

describe('findClinic', () => {
  const loddon = makePlace({ name: 'The Loddon Vale Practice', ...at(51.45), phone: '0118 969 0160' })
  const parkside = makePlace({ name: 'Parkside Family Practice', ...at(51.44), phone: '+44 118 926 0026' })
  const parkside2 = makePlace({ name: 'Parkside Family Practice', ...at(51.43), phone: '0118 926 0026' })
  const clinics = [loddon, parkside, parkside2]

  it('prefers the practice named in the listing', () => {
    expect(findClinic(makePlace({ ...at(51.4501) }), 'Loddon Vale', clinics)).toBe(loddon)
    expect(findClinic(makePlace({ ...at(51.431) }), 'Parkside Family Practice', clinics)).toBe(parkside2)
  })
  it('then a shared phone number, nearest first', () => {
    expect(findClinic(makePlace({ ...at(51.432), phone: '0118 926 0026' }), '', clinics)).toBe(parkside2)
  })
  it('then a clinic in the same building', () => {
    expect(findClinic(makePlace({ ...at(51.4502) }), '', clinics)).toBe(loddon)
    expect(findClinic(makePlace({ ...at(51.47) }), '', clinics)).toBeNull()
  })
  it('does not put a doctor from another named practice in the same building into this one', () => {
    expect(findClinic(makePlace({ ...at(51.4501), phone: '0118 969 7307' }), 'Woodley Centre Surgery', clinics)).toBeNull()
  })
})

describe('groupByClinic', () => {
  it('lists doctors under their clinic, with their own ratings', () => {
    const loddon = makePlace({ id: 'lv', name: 'The Loddon Vale Practice', ...at(51.45), rating: r(2.5, 127), doctors: ['Dr Old'] })
    const chivers = makePlace({ name: 'Dr L Chivers - the Loddon Vale Practice', ...at(51.4501), rating: r(3, 2), phone: '1', website: 'w', hours: 'h' })
    const patel = makePlace({ name: 'Dr K Patel', ...at(51.4502), address: '6 Hurricane Way' })
    const out = groupByClinic([chivers, loddon, patel], 'gp')
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ id: 'lv', doctors: ['Dr Old', 'Dr L Chivers', 'Dr K Patel'], rating: r(2.5, 127), doctorRatings: { 'Dr L Chivers': r(3, 2) }, phone: '1', website: 'w', hours: 'h' })
    expect(loddon.doctors).toEqual(['Dr Old']) // inputs are not changed
  })

  it('builds a card for a practice that only its doctors list', () => {
    const docs = ['Dr C J Reeder', 'Dr M Reed', 'Dr R Joshi'].map((d, i) =>
      makePlace({ name: `${d} - Woodley Centre Surgery`, ...at(51.46 + i * 0.00001), rating: i === 2 ? null : r(5 - i * 3, 2), sector: 'unknown' }))
    const [card] = groupByClinic(docs, 'gp')
    expect(card).toMatchObject({ name: 'Woodley Centre Surgery', doctors: ['Dr C J Reeder', 'Dr M Reed', 'Dr R Joshi'], rating: null, sector: 'likely-nhs' })
    expect(card.id).toMatch(/^clinic\//)
    expect(Object.keys(card.doctorRatings!)).toEqual(['Dr C J Reeder', 'Dr M Reed'])
    expect(groupByClinic([makePlace({ name: 'Dr X - the Elm Surgery', rating: null })], 'gp')[0]).toMatchObject({ name: 'The Elm Surgery', doctorRatings: {} })
  })

  it('keeps a doctor with no clinic as their own card', () => {
    const solo = makePlace({ name: 'Dr R Perry', ...at(52), address: '1 Road' })
    expect(groupByClinic([solo, makePlace({ name: 'Kennet Surgery', ...at(51) })], 'gp')[1]).toEqual(solo)
  })
})
