import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearRatingsCache, fetchRatings, RATED_LIMIT, score } from './ratings'
import { priceCheckUrl, priceFor, TYPICAL_PRIVATE_GP } from './pricing'
import { demoOrigin, demoPlaces } from './demo'
import { SPECIALTIES } from '../config/specialties'
import { GP, jsonResponse, makePlace, mockFetch } from '../test/fixtures'

describe('ratings', () => {
  beforeEach(() => { clearRatingsCache(); vi.stubEnv('VITE_GOOGLE_PLACES_KEY', 'k') })
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

  it('looks up the nearest places once each, caching results', async () => {
    const places = Array.from({ length: RATED_LIMIT + 2 }, (_, i) => makePlace({ distanceMi: i }))
    const f = mockFetch((_url, init) => {
      const q = JSON.parse(init!.body as string).textQuery as string
      return q.startsWith(places[0].name) ? jsonResponse({ places: [{ rating: 4.2, userRatingCount: 9, googleMapsUri: 'u' }] })
        : q.startsWith(places[1].name) ? jsonResponse({}, 500)
        : jsonResponse({ places: [{}] })
    })
    const r = await fetchRatings(places)
    expect(Object.keys(r)).toHaveLength(RATED_LIMIT)
    expect(r[places[0].id]).toEqual({ stars: 4.2, count: 9, source: 'google', url: 'u' })
    expect(r[places[1].id]).toBeNull()
    expect(r[places[2].id]).toBeNull()
    await fetchRatings(places.slice(0, 1))
    expect(f).toHaveBeenCalledTimes(RATED_LIMIT)
  })

  it('handles missing counts and URLs', async () => {
    mockFetch(() => jsonResponse({ places: [{ rating: 3 }] }))
    const p = makePlace()
    expect((await fetchRatings([p]))[p.id]).toEqual({ stars: 3, count: 0, source: 'google', url: '' })
  })

  it('weights stars by review count', () => {
    expect(score(null)).toBe(-1)
    expect(score({ stars: 4.6, count: 300, source: 'google' })).toBeGreaterThan(score({ stars: 4.9, count: 3, source: 'google' }))
  })
})

describe('pricing', () => {
  it('uses a listed price, a typical private GP range, or nothing', () => {
    expect(priceFor(makePlace({ price: '£60' }), 'gp', false)).toEqual({ amount: '£60', kind: 'listed' })
    expect(priceFor(makePlace({ price: '£60' }), 'gp', true)!.kind).toBe('sample')
    expect(priceFor(makePlace({ sector: 'private' }), 'any', false)).toEqual({ amount: TYPICAL_PRIVATE_GP.range, kind: 'typical' })
    expect(priceFor(makePlace({ sector: 'private' }), 'dentist', false)).toBeNull()
    expect(priceFor(makePlace(), 'gp', false)).toBeNull()
  })
  it('links to the website or a fees search', () => {
    expect(priceCheckUrl({ name: 'A', address: '', website: 'a.com' })).toBe('https://a.com')
    expect(priceCheckUrl({ name: 'A', address: 'x, Reading', website: 'http://a.com' })).toBe('http://a.com')
    expect(priceCheckUrl({ name: 'A', address: 'x, Reading', website: '' })).toContain(encodeURIComponent('A Reading private GP prices'))
    expect(priceCheckUrl({ name: 'A', address: 'x', website: '' })).toContain('duckduckgo')
  })
})

describe('demo data', () => {
  it('picks a sample town from the postcode', () => {
    expect(demoOrigin('m1 1ae').label).toBe('M1 area, Manchester (sample)')
    expect(demoOrigin('zz9').label).toBe('Westminster (sample location)')
  })
  it('makes stable sample places inside the radius for every specialty', () => {
    const o = demoOrigin('LS1')
    for (const spec of SPECIALTIES) {
      const list = demoPlaces(spec, o, 2)
      expect(list.length).toBeGreaterThanOrEqual(9)
      expect(list.every((p) => p.distanceMi <= 2 && p.phone.startsWith('01632 960'))).toBe(true)
    }
    expect(demoPlaces(GP, o, 2)).toEqual(demoPlaces(GP, o, 2))
  })
})
