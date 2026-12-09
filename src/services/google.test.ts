import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { box, compactHours, findPlacesGoogle, GoogleError, hasGoogleKey, MAX_PAGES, mergeOsm, normalize, type GooglePlace } from './google'
import { ANY, GP, jsonResponse, makePlace, mockFetch, ORIGIN } from '../test/fixtures'

const gPlace = (over: Partial<GooglePlace> = {}): GooglePlace => ({
  id: 'g1',
  displayName: { text: 'The Loddon Vale Practice' },
  formattedAddress: 'Hurricane Way, Woodley, Reading RG5 4UX, UK',
  location: { latitude: ORIGIN.lat + 0.005, longitude: ORIGIN.lon },
  nationalPhoneNumber: '0118 969 0160',
  websiteUri: 'https://loddonvale.example',
  regularOpeningHours: { weekdayDescriptions: ['Monday: 8:00 AM – 6:30 PM', 'Tuesday: 8:00 AM – 6:30 PM', 'Wednesday: Closed'] },
  rating: 2.5,
  userRatingCount: 127,
  googleMapsUri: 'https://maps.google.com/?cid=1',
  accessibilityOptions: { wheelchairAccessibleEntrance: true },
  ...over,
})

beforeEach(() => vi.stubEnv('VITE_GOOGLE_PLACES_KEY', 'test-key'))
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

describe('hasGoogleKey', () => {
  it('reads the key from the environment', () => {
    expect(hasGoogleKey()).toBe(true)
    vi.stubEnv('VITE_GOOGLE_PLACES_KEY', '')
    expect(hasGoogleKey()).toBe(false)
  })
})

describe('compactHours', () => {
  it('groups consecutive days with the same hours', () => {
    expect(compactHours(['Monday: 9 AM', 'Tuesday: 9 AM', 'Wednesday: 9 AM', 'Saturday: Closed'])).toBe('Mon–Wed 9 AM; Sat Closed')
    expect(compactHours()).toBe('')
  })
})

describe('box', () => {
  it('surrounds the search circle', () => {
    const { rectangle } = box(ORIGIN, 1)
    expect(rectangle.low.latitude).toBeLessThan(ORIGIN.lat)
    expect(rectangle.high.longitude).toBeGreaterThan(ORIGIN.lon)
    expect(rectangle.high.latitude - ORIGIN.lat).toBeCloseTo(1609.344 / 111320)
  })
})

describe('normalize', () => {
  it('maps a Google place', () => {
    const p = normalize(gPlace(), GP, ORIGIN)!
    expect(p).toMatchObject({
      id: 'google/g1', name: 'The Loddon Vale Practice', address: 'Hurricane Way, Woodley, Reading RG5 4UX',
      phone: '0118 969 0160', hours: 'Mon–Tue 8:00 AM – 6:30 PM; Wed Closed', wheelchair: 'yes',
      sector: 'likely-nhs', source: 'google', rating: { stars: 2.5, count: 127, source: 'google' },
    })
  })
  it('copes with missing fields', () => {
    expect(normalize(gPlace({ location: undefined }), GP, ORIGIN)).toBeNull()
    const p = normalize({ id: 'x', location: { latitude: 1, longitude: 1 } }, GP, ORIGIN)!
    expect(p).toMatchObject({ name: 'Unnamed gp practice', rating: null, phone: '', wheelchair: '' })
  })
})

describe('findPlacesGoogle', () => {
  it('sends a restricted, typed search and pages through results', async () => {
    let call = 0
    const f = mockFetch(() => jsonResponse(call++ === 0
      ? { places: [gPlace()], nextPageToken: 'next' }
      : { places: [gPlace({ id: 'g2', displayName: { text: 'Dr K Patel' } })] }))
    const list = await findPlacesGoogle(GP, ORIGIN, 2)
    expect(list.map((p) => p.name)).toEqual(['The Loddon Vale Practice', 'Dr K Patel'])
    const [url, init] = f.mock.calls[0]
    expect(url).toContain('places:searchText')
    expect((init!.headers as Record<string, string>)['X-Goog-Api-Key']).toBe('test-key')
    const body = JSON.parse(init!.body as string)
    expect(body).toMatchObject({ textQuery: 'GP surgery', includedType: 'doctor', regionCode: 'GB' })
    expect(JSON.parse(f.mock.calls[1][1]!.body as string).pageToken).toBe('next')
  })

  it('stops after MAX_PAGES', async () => {
    const f = mockFetch(() => jsonResponse({ places: [], nextPageToken: 'more' }))
    await findPlacesGoogle(GP, ORIGIN, 2)
    expect(f).toHaveBeenCalledTimes(MAX_PAGES)
  })

  it('searches by name without a type, and drops duplicates, closed and far places', async () => {
    const f = mockFetch(() => jsonResponse({
      places: [
        gPlace(),
        gPlace(), // same id from another query
        gPlace({ id: 'closed', businessStatus: 'CLOSED_PERMANENTLY' }),
        gPlace({ id: 'far', location: { latitude: ORIGIN.lat + 0.1, longitude: ORIGIN.lon } }),
      ],
    }))
    const list = await findPlacesGoogle(ANY, ORIGIN, 2, ' Dr Patel ')
    expect(list.map((p) => p.id)).toEqual(['google/g1'])
    const body = JSON.parse(f.mock.calls[0][1]!.body as string)
    expect(body.textQuery).toBe('Dr Patel GP surgery')
    expect(body.includedType).toBeUndefined()
    expect(f).toHaveBeenCalledTimes(ANY.google.length)
  })

  it('leaves physios and skin clinics out of a GP search', async () => {
    mockFetch(() => jsonResponse({
      places: [
        gPlace(),
        gPlace({ id: 'physio', displayName: { text: '3 Way Physio' }, types: ['doctor', 'health'] }),
        gPlace({ id: 'derma', displayName: { text: 'Skin Experts' }, types: ['skin_care_clinic', 'doctor'] }),
      ],
    }))
    expect((await findPlacesGoogle(GP, ORIGIN, 2)).map((p) => p.id)).toEqual(['google/g1'])
  })

  it('handles an empty response', async () => {
    mockFetch(() => jsonResponse({}))
    expect(await findPlacesGoogle(GP, ORIGIN, 2)).toEqual([])
  })

  it('throws GoogleError on an HTTP error or when unreachable', async () => {
    mockFetch(() => jsonResponse({}, 403))
    await expect(findPlacesGoogle(GP, ORIGIN, 2)).rejects.toThrow(new GoogleError('Google Places returned 403'))
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))))
    await expect(findPlacesGoogle(GP, ORIGIN, 2)).rejects.toBeInstanceOf(GoogleError)
  })
})

describe('mergeOsm', () => {
  const google = makePlace({ id: 'google/1', name: 'The Loddon Vale Practice', lat: 51.45, lon: -0.9, phone: '0118 1', sector: 'likely-nhs' })

  it('adds OpenStreetMap details to the matching listing', () => {
    const osm = makePlace({ id: 'way/1', name: 'Loddon Vale Practice', lat: 51.4505, lon: -0.9, phone: '0118 2', ods: 'J81036', doctors: ['Dr A'], sector: 'nhs', osmUrl: 'osm', speciality: 'general' })
    const [m] = mergeOsm([google], [osm])
    expect(m).toMatchObject({ id: 'google/1', phone: '0118 1', ods: 'J81036', doctors: ['Dr A'], sector: 'nhs', osmUrl: 'osm', speciality: 'general' })
  })

  it('fills gaps from OpenStreetMap and keeps the Google sector when OSM has no signal', () => {
    const bare = { ...google, phone: '', website: '', hours: '', address: '' }
    const osm = makePlace({ name: 'Loddon Vale', lat: 51.45, lon: -0.9, phone: '2', website: 'w', hours: 'h', address: 'a', sector: 'unknown' })
    expect(mergeOsm([bare], [osm])[0]).toMatchObject({ phone: '2', website: 'w', hours: 'h', address: 'a', sector: 'likely-nhs' })
  })

  it('matches an unnamed-word listing only when very close, and uses each OSM listing once', () => {
    const plain = makePlace({ id: 'google/2', name: 'The Surgery', lat: 51.45, lon: -0.9 })
    const near = makePlace({ id: 'n', name: 'Something', lat: 51.4501, lon: -0.9, ods: 'X' })
    const [a, b] = mergeOsm([plain, { ...plain, id: 'google/3' }], [near])
    expect(a.ods).toBe('X')
    expect(b.ods).toBe('')
  })

  it('leaves listings without a match unchanged', () => {
    const far = makePlace({ name: 'Loddon Vale Practice', lat: 51.46, lon: -0.9 })
    const other = makePlace({ name: 'Kennet Surgery', lat: 51.45, lon: -0.9 })
    expect(mergeOsm([google], [far, other])[0]).toBe(google)
  })
})
