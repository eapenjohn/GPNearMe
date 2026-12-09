import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildQuery, classify, dedupe, findPlaces, isExcluded, normalize, OVERPASS, safeName } from './osm'
import { NetworkError } from './http'
import { ANY, GP, jsonResponse, makePlace, mockFetch, ORIGIN } from '../test/fixtures'

afterEach(() => vi.unstubAllGlobals())

describe('classify', () => {
  it('spots NHS and public operators', () => {
    expect(classify({ operator: 'NHS Berkshire' }, 'dentist')).toBe('nhs')
    expect(classify({ 'operator:type': 'public' }, 'dentist')).toBe('nhs')
  })
  it('spots private operators and brands', () => {
    expect(classify({ 'operator:type': 'private' }, 'gp')).toBe('private')
    expect(classify({ name: 'BUPA Health Centre' }, 'gp')).toBe('private')
  })
  it('treats unlabelled GP surgeries and named GPs as likely NHS', () => {
    expect(classify({ name: 'Woodley Surgery' }, 'gp')).toBe('likely-nhs')
    expect(classify({ name: 'Dr K Patel' }, 'gp')).toBe('likely-nhs')
    expect(classify({ name: 'Brookside Group Practice' }, 'any')).toBe('likely-nhs')
  })
  it('leaves anything else unknown', () => {
    expect(classify({ name: 'Smile Dental' }, 'dentist')).toBe('unknown')
    expect(classify({ name: 'Derma Reading' }, 'gp')).toBe('unknown')
    expect(classify({ name: 'Woodley Surgery' }, 'dentist')).toBe('unknown')
    expect(classify({}, 'gp')).toBe('unknown')
  })
})

describe('isExcluded', () => {
  it('keeps physios and skin clinics out of GP searches only', () => {
    expect(isExcluded(GP, '3 Way Physio')).toBe(true)
    expect(isExcluded(GP, 'Derma Reading')).toBe(true)
    expect(isExcluded(GP, 'Some Clinic', ['skin_care_clinic', 'doctor'])).toBe(true)
    expect(isExcluded(GP, 'The Loddon Vale Practice', ['doctor'])).toBe(false)
    expect(isExcluded(ANY, '3 Way Physio')).toBe(false)
  })
  it('drops excluded OpenStreetMap results', async () => {
    mockFetch(() => jsonResponse({ elements: [
      { type: 'node', id: 1, lat: ORIGIN.lat, lon: ORIGIN.lon, tags: { name: 'Kennet Surgery' } },
      { type: 'node', id: 2, lat: ORIGIN.lat, lon: ORIGIN.lon, tags: { name: 'Derma Reading' } },
    ] }))
    expect((await findPlaces(GP, ORIGIN, 2)).map((p) => p.name)).toEqual(['Kennet Surgery'])
  })
})

describe('normalize', () => {
  it('maps OpenStreetMap tags to a place', () => {
    const p = normalize({
      type: 'way', id: 7, center: { lat: ORIGIN.lat, lon: ORIGIN.lon },
      tags: {
        name: 'Loddon Vale Practice', 'addr:housenumber': '6', 'addr:street': 'Hurricane Way', 'addr:town': 'Woodley', 'addr:postcode': 'RG5 4UX',
        'contact:phone': '0118 969 0160', 'healthcare:speciality': 'general;family_medicine', 'ref:GB:nhs': 'J81036',
        doctor: 'Dr A; Dr B', fee: '£50', wheelchair: 'yes',
      },
    }, GP, ORIGIN)!
    expect(p).toMatchObject({
      id: 'way/7', name: 'Loddon Vale Practice', address: '6 Hurricane Way, Woodley, RG5 4UX', phone: '0118 969 0160',
      speciality: 'general, family medicine', ods: 'J81036', doctors: ['Dr A', 'Dr B'], price: '£50', sector: 'likely-nhs',
      osmUrl: 'https://www.openstreetmap.org/way/7', source: 'osm', distanceMi: 0,
    })
  })
  it('names unnamed places and skips places without a position', () => {
    expect(normalize({ type: 'node', id: 1, lat: 1, lon: 1 }, GP, ORIGIN)!.name).toBe('Unnamed gp practice')
    expect(normalize({ type: 'node', id: 1, tags: {} }, GP, ORIGIN)).toBeNull()
  })
})

describe('dedupe', () => {
  it('drops a second listing with the same name at the same spot', () => {
    const a = makePlace({ name: 'A', lat: 1, lon: 1 })
    expect(dedupe([a, { ...a, id: 'x' }, makePlace({ name: 'B' })])).toHaveLength(2)
  })
})

describe('buildQuery', () => {
  it('filters by tag and, when given, by a safe name pattern', () => {
    expect(buildQuery(GP, ORIGIN, 1)).toContain('nwr[amenity=doctors](around:1609,51.4535,-0.9016);')
    expect(safeName('Dr O’Brien (x)')).toBe('O.Brien .x.')
    expect(buildQuery(GP, ORIGIN, 1, 'Dr Patel')).toContain('~"Patel",i]')
  })
})

describe('findPlaces', () => {
  it('returns normalised places from the first working server', async () => {
    const f = mockFetch((url) => url === OVERPASS[0]
      ? jsonResponse({}, 502)
      : jsonResponse({ elements: [{ type: 'node', id: 1, lat: ORIGIN.lat, lon: ORIGIN.lon, tags: { name: 'Kennet Surgery' } }] }))
    const list = await findPlaces(GP, ORIGIN, 2)
    expect(list.map((p) => p.name)).toEqual(['Kennet Surgery'])
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('handles a response without elements', async () => {
    mockFetch(() => jsonResponse({}))
    expect(await findPlaces(GP, ORIGIN, 2)).toEqual([])
  })

  it('says the service is busy when every server errors', async () => {
    mockFetch(() => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('html') } }) as unknown as Response)
    await expect(findPlaces(GP, ORIGIN, 2)).rejects.toThrow('busy')
  })

  it('throws NetworkError when no server can be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))))
    await expect(findPlaces(GP, ORIGIN, 2)).rejects.toBeInstanceOf(NetworkError)
  })
})
