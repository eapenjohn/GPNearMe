import { describe, expect, it } from 'vitest'
import { baseName, describe as describePlace, portals, relatedClinics, sampleReviews } from './content'
import { GP, makePlace, ANY } from '../../test/fixtures'

describe('portals', () => {
  it('links straight to nhs.uk when the ODS code is known', () => {
    const links = portals(makePlace({ ods: 'J81036' }))
    expect(links.find((l) => l.name === 'NHS website')).toMatchObject({ direct: true, url: expect.stringContaining('/J81036/') })
    expect(links.map((l) => l.name)).not.toContain('Trustpilot')
  })
  it('uses best-match searches otherwise, plus Trustpilot for private clinics and the GMC for doctors', () => {
    const links = portals(makePlace({ sector: 'private', googleUrl: 'https://maps.google.com/?cid=1' }), 'Dr A')
    expect(links[0].url).toBe('https://maps.google.com/?cid=1')
    expect(links.find((l) => l.name === 'NHS website')!.direct).toBeUndefined()
    expect(links.map((l) => l.name)).toEqual(expect.arrayContaining(['Trustpilot', 'GMC medical register']))
    expect(portals(makePlace({ address: 'Reading' }))[0].url).toContain('google.com/maps/search')
  })
})

describe('describe', () => {
  it('summarises a practice', () => {
    const text = describePlace(makePlace({ name: 'Kennet Surgery', hours: 'Mon 9-5', wheelchair: 'yes', doctors: ['Dr A'], description: 'Busy.' }), GP)
    expect(text).toContain('Kennet Surgery is a (most likely NHS) GP practice at 1 High Street')
    expect(text).toContain('Opening hours: Mon 9-5.')
    expect(text).toContain('step-free')
    expect(text).toContain('Doctors listed here: Dr A.')
    expect(text).toContain('Busy.')
  })
  it('summarises a doctor, and uses the speciality and sector', () => {
    const text = describePlace(makePlace({ name: 'Derma', speciality: 'dermatology', sector: 'private', address: '' }), ANY, 'Dr B')
    expect(text).toBe('Dr B is listed at Derma, a private dermatology service. It is ' + text.split('It is ')[1])
    expect(describePlace(makePlace({ sector: 'nhs', address: '' }), ANY)).toMatch(/is an NHS practice\./)
  })
})

describe('sampleReviews', () => {
  it('is stable for a seed and names no real review site', () => {
    const r = sampleReviews('x')
    expect(r.map((x) => x.label)).toEqual(['Sample review 1', 'Sample review 2', 'Sample review 3'])
    expect(sampleReviews('x')).toEqual(r)
  })
})

describe('relatedClinics', () => {
  it('finds branches by operator or base name, and doctors by name', () => {
    const main = makePlace({ name: 'Elm Practice', operator: 'Elm Group', doctors: ['Dr A'] })
    const branch = makePlace({ name: 'Elm Practice (Branch Surgery)' })
    const sameOp = makePlace({ name: 'Other', operator: 'elm group' })
    const other = makePlace({ name: 'Kennet', doctors: ['Dr A'] })
    expect(baseName('Elm Practice Branch')).toBe('elm practice')
    expect(relatedClinics(main, undefined, [main, branch, sameOp, other])).toEqual([branch, sameOp])
    expect(relatedClinics(main, 'Dr A', [main, branch, other])).toEqual([main, other])
  })
})
