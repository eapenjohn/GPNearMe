import { afterEach, describe, expect, it, vi } from 'vitest'
import { currentPosition, distanceMi, geocode, reverseGeocode } from './geo'
import { NetworkError } from './http'
import { jsonResponse, mockFetch } from '../test/fixtures'

afterEach(() => vi.unstubAllGlobals())

describe('geocode', () => {
  it('rejects an empty query', async () => {
    await expect(geocode('  ')).rejects.toThrow('Enter a postcode')
  })

  it('looks up a full postcode', async () => {
    const f = mockFetch(() => jsonResponse({ result: { postcode: 'RG5 4NH', latitude: 51.45, longitude: -0.9, admin_district: 'Wokingham' } }))
    expect(await geocode('rg5 4nh')).toEqual({ lat: 51.45, lon: -0.9, label: 'RG5 4NH, Wokingham' })
    expect(f.mock.calls[0][0]).toBe('https://api.postcodes.io/postcodes/rg54nh')
  })

  it('falls back to an outcode', async () => {
    mockFetch((url) => url.includes('/outcodes/')
      ? jsonResponse({ result: { outcode: 'RG5', latitude: 51.4, longitude: -0.8, admin_district: ['Wokingham'] } })
      : jsonResponse({}, 404))
    expect(await geocode('RG5')).toEqual({ lat: 51.4, lon: -0.8, label: 'RG5, Wokingham' })
  })

  it('falls back to a place name', async () => {
    mockFetch((url) => url.includes('/places')
      ? jsonResponse({ result: [{ name_1: 'Leeds', latitude: 53.8, longitude: -1.5, region: 'Yorkshire' }] })
      : url.includes('/outcodes/') ? jsonResponse({ result: { outcode: 'X', latitude: null, longitude: 0 } }) : jsonResponse({}, 404))
    expect(await geocode('Leeds')).toEqual({ lat: 53.8, lon: -1.5, label: 'Leeds, Yorkshire' })
  })

  it('explains when nothing matches', async () => {
    mockFetch((url) => (url.includes('/places') ? jsonResponse({ result: [] }) : jsonResponse({}, 404)))
    await expect(geocode('Nowhere')).rejects.toThrow('couldn’t find')
  })

  it('throws NetworkError when offline', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('failed'))))
    await expect(geocode('RG5 4NH')).rejects.toBeInstanceOf(NetworkError)
  })
})

describe('reverseGeocode', () => {
  it('labels the nearest postcode', async () => {
    mockFetch(() => jsonResponse({ result: [{ postcode: 'RG5 4NH' }] }))
    expect(await reverseGeocode({ lat: 1, lon: 2 })).toEqual({ lat: 1, lon: 2, label: 'Near RG5 4NH' })
  })

  it('uses a generic label when nothing is found or offline', async () => {
    mockFetch(() => jsonResponse({}, 404))
    expect((await reverseGeocode({ lat: 1, lon: 2 })).label).toBe('Your location')
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('x'))))
    expect((await reverseGeocode({ lat: 1, lon: 2 })).label).toBe('Your location')
  })
})

describe('currentPosition', () => {
  const setGeo = (g: unknown) => Object.defineProperty(navigator, 'geolocation', { value: g, configurable: true })

  it('rejects without geolocation support', async () => {
    setGeo(undefined)
    await expect(currentPosition()).rejects.toThrow('can’t share its location')
  })

  it('resolves the browser position', async () => {
    setGeo({ getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude: 5, longitude: 6 } } as GeolocationPosition) })
    expect(await currentPosition()).toEqual({ lat: 5, lon: 6 })
  })

  it('rejects when access is blocked', async () => {
    setGeo({ getCurrentPosition: (_ok: PositionCallback, fail: () => void) => fail() })
    await expect(currentPosition()).rejects.toThrow('blocked')
  })
})

describe('distanceMi', () => {
  it('is zero for the same point and about 69 miles per degree of latitude', () => {
    expect(distanceMi({ lat: 51, lon: 0 }, { lat: 51, lon: 0 })).toBe(0)
    expect(distanceMi({ lat: 51, lon: 0 }, { lat: 52, lon: 0 })).toBeCloseTo(69.1, 0)
  })
})
