import { vi } from 'vitest'
import type { Origin, Place } from '../types'
import { SPECIALTIES } from '../config/specialties'

export const ORIGIN: Origin = { lat: 51.4535, lon: -0.9016, label: 'RG5 4NH, Wokingham' }
export const GP = SPECIALTIES.find((s) => s.id === 'gp')!
export const ANY = SPECIALTIES.find((s) => s.id === 'any')!

let n = 0
export function makePlace(over: Partial<Place> = {}): Place {
  n++
  return {
    id: `node/${n}`,
    name: `Practice ${n}`,
    lat: ORIGIN.lat + 0.001 * n,
    lon: ORIGIN.lon,
    distanceMi: 0.1 * n,
    address: '1 High Street, Reading, RG5 4AA',
    phone: '',
    website: '',
    hours: '',
    speciality: '',
    wheelchair: '',
    description: '',
    operator: '',
    price: '',
    ods: '',
    doctors: [],
    sector: 'likely-nhs',
    osmUrl: '',
    ...over,
  }
}

/** A fetch Response stand-in. */
export function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as Response
}

/** Replaces global fetch with a mock that answers by URL. */
export function mockFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const fn = vi.fn((input: RequestInfo | URL, init?: RequestInit) => Promise.resolve(handler(String(input), init)))
  vi.stubGlobal('fetch', fn)
  return fn
}
