import { describe, expect, it } from 'vitest'
import { matchesName, norm, sectorCounts, siteUrl, visiblePlaces, type ResultFilters } from './results'
import { contactSearchUrl, firstPhone, plot, RADAR, ringLabel, tel } from './format'
import { makePlace } from '../test/fixtures'
import type { Place } from '../types'

describe('name matching', () => {
  it('ignores case, "Dr" and punctuation', () => {
    expect(norm('Dr. K  Patel!')).toBe('k patel')
    const p = makePlace({ name: 'Woodley Surgery', doctors: ['Dr K Patel'] })
    expect(matchesName(p, 'dr patel')).toBe(true)
    expect(matchesName(p, 'woodley')).toBe(true)
    expect(matchesName(p, 'smith')).toBe(false)
    expect(matchesName(p, '  ')).toBe(true)
  })
})

describe('visiblePlaces', () => {
  const a = makePlace({ name: 'Bravo', distanceMi: 0.5, sector: 'nhs', rating: { stars: 3, count: 50, source: 'google' } })
  const b = makePlace({ name: 'Alpha', distanceMi: 1, sector: 'private', rating: { stars: 4.8, count: 200, source: 'google' }, address: 'Mill Lane' })
  const c = makePlace({ name: 'Charlie', distanceMi: 1.5, sector: 'likely-nhs' })
  const far = makePlace({ name: 'Far', distanceMi: 3 })
  const all = [c, b, a, far]
  const base: ResultFilters = { radius: 2, sector: 'all', text: '', sort: 'distance', ratingOf: (p: Place) => p.rating ?? null }
  const names = (f: Partial<ResultFilters>) => visiblePlaces(all, { ...base, ...f }).map((p) => p.name)

  it('keeps places inside the radius, nearest first', () => {
    expect(names({})).toEqual(['Bravo', 'Alpha', 'Charlie'])
  })
  it('sorts by name or by weighted rating', () => {
    expect(names({ sort: 'name' })).toEqual(['Alpha', 'Bravo', 'Charlie'])
    expect(names({ sort: 'rating' })).toEqual(['Alpha', 'Bravo', 'Charlie'])
  })
  it('breaks rating ties by distance', () => {
    expect(visiblePlaces([c, makePlace({ name: 'D', distanceMi: 1.2 })], { ...base, sort: 'rating' }).map((p) => p.name)).toEqual(['D', 'Charlie'])
  })
  it('filters by sector and text', () => {
    expect(names({ sector: 'nhs' })).toEqual(['Bravo', 'Charlie'])
    expect(names({ sector: 'private' })).toEqual(['Alpha'])
    expect(names({ text: 'mill' })).toEqual(['Alpha'])
  })
  it('counts each sector', () => {
    expect(sectorCounts(all)).toEqual({ all: 4, nhs: 3, private: 1 })
  })
})

describe('format helpers', () => {
  it('builds URLs and phone links', () => {
    expect(siteUrl('a.com')).toBe('https://a.com')
    expect(firstPhone('0118 1; 0118 2')).toBe('0118 1')
    expect(tel('+44 (0)118 969, x')).toBe('tel:+440118969')
    expect(contactSearchUrl({ name: 'A', address: 'x, Reading', website: '' })).toContain(encodeURIComponent('A Reading phone'))
    expect(contactSearchUrl({ name: 'A', address: 'x', website: 'a.com' })).toBe('https://a.com')
    expect(contactSearchUrl({ name: 'A', address: 'x', website: '' })).toContain(encodeURIComponent('A  phone'))
  })
  it('labels rings and plots north up', () => {
    expect(ringLabel(0.333)).toBe('0.3 mi')
    expect(ringLabel(3.333)).toBe('3.3 mi')
    expect(plot({ lat: 0, lon: 0 }, { lat: 0, lon: 0 }, 1)).toEqual([RADAR.C, RADAR.C])
    const [x, y] = plot({ lat: 51, lon: 0 }, { lat: 51 + 1 / 69, lon: 0 }, 1)
    expect(x).toBeCloseTo(RADAR.C)
    expect(y).toBeCloseTo(RADAR.C - RADAR.R)
  })
})
