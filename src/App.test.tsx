import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { NetworkError } from './services/http'
import { GoogleError } from './services/google'
import { STORE_KEY } from './hooks/useSavedSearch'
import { makePlace, ORIGIN } from './test/fixtures'
import type { Place } from './types'

// All data services are mocked: no network in unit tests.
const geo = vi.hoisted(() => ({ geocode: vi.fn(), reverseGeocode: vi.fn(), currentPosition: vi.fn() }))
const osm = vi.hoisted(() => ({ findPlaces: vi.fn() }))
const google = vi.hoisted(() => ({ findPlacesGoogle: vi.fn(), hasGoogleKey: vi.fn(() => false) }))
const ratings = vi.hoisted(() => ({ fetchRatings: vi.fn() }))

vi.mock('./services/geo', async (orig) => ({ ...(await orig<object>()), ...geo }))
vi.mock('./services/osm', async (orig) => ({ ...(await orig<object>()), ...osm }))
vi.mock('./services/google', async (orig) => ({ ...(await orig<object>()), ...google }))
vi.mock('./services/ratings', async (orig) => ({ ...(await orig<object>()), ...ratings }))

const loddon = makePlace({ id: 'google/lv', name: 'The Loddon Vale Practice', distanceMi: 0.7, source: 'google', rating: { stars: 2.5, count: 127, source: 'google' } })
const chivers = makePlace({ id: 'google/ch', name: 'Dr L Chivers - the Loddon Vale Practice', distanceMi: 0.7, source: 'google', rating: { stars: 3, count: 2, source: 'google' } })
const berkshire = makePlace({ id: 'google/bc', name: 'The Berkshire Clinic', distanceMi: 1.8, sector: 'private', source: 'google', rating: { stars: 4.9, count: 293, source: 'google' } })

async function searchFor(postcode = 'RG5 4NH') {
  const box = screen.getByLabelText('Postcode or town')
  await userEvent.clear(box)
  await userEvent.type(box, postcode)
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))
}
const cardNames = () => screen.getAllByRole('listitem').filter((li) => li.classList.contains('card')).map((li) => within(li).getByRole('heading').textContent)

beforeEach(() => {
  geo.geocode.mockResolvedValue(ORIGIN)
  google.hasGoogleKey.mockReturnValue(false)
})
afterEach(() => vi.clearAllMocks())

describe('App', () => {
  it('opens the privacy and terms pages from the footer and goes back to search', async () => {
    location.hash = ''
    render(<App />)
    const go = (hash: string) => act(() => { location.hash = hash; window.dispatchEvent(new HashChangeEvent('hashchange')) })
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '#privacy')
    go('#privacy')
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Postcode or town')).not.toBeInTheDocument()
    go('#terms')
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of use' })).toBeInTheDocument()
    go('')
    expect(screen.getByLabelText('Postcode or town')).toBeInTheDocument()
  })

  it('starts with an empty state', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Pick a type of care and a postcode' })).toBeInTheDocument()
  })

  it('lists Google results by clinic, then merges OpenStreetMap NHS details', async () => {
    google.hasGoogleKey.mockReturnValue(true)
    google.findPlacesGoogle.mockResolvedValue([loddon, chivers, berkshire])
    let resolveOsm!: (p: Place[]) => void
    osm.findPlaces.mockReturnValue(new Promise((r) => { resolveOsm = r }))
    render(<App />)
    await searchFor()

    expect(await screen.findByText('2 results')).toBeInTheDocument()
    expect(cardNames()).toEqual(['The Loddon Vale Practice', 'The Berkshire Clinic'])
    expect(screen.getByText('Doctor at this clinic')).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('This is not medical advice')
    expect(screen.getByRole('button', { name: 'Dr L Chivers' }).parentElement).toHaveTextContent('\u2605 3.0 (2)')
    expect(screen.getByText(/Adding NHS details/)).toBeInTheDocument()
    expect(screen.getByText(/Live data comes from Google Maps/)).toBeInTheDocument()
    expect(google.findPlacesGoogle).toHaveBeenCalledWith(expect.objectContaining({ id: 'gp' }), ORIGIN, 2, '')
    expect(screen.getByText('Google Maps', { selector: '.google-attribution' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /OpenStreetMap contributors, ODbL/ })).toBeNull()

    resolveOsm([makePlace({ name: 'Loddon Vale Practice', lat: loddon.lat, lon: loddon.lon, ods: 'J81036', sector: 'nhs', osmUrl: 'osm/lv', doctors: ['Dr A Osm'] })])
    await waitFor(() => expect(screen.queryByText(/Adding NHS details/)).toBeNull())
    expect(screen.getByText('2 doctors at this clinic')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^NHS 1/ })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Map details' })).toHaveLength(1)
    expect(screen.getByRole('link', { name: /OpenStreetMap contributors, ODbL/ })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright')
    // Google terms: no Places content is persisted, only the search form and theme
    const stored = Object.keys(localStorage).map((k) => localStorage.getItem(k)).join(' ')
    for (const s of ['Loddon Vale', 'Berkshire Clinic', 'Chivers', loddon.address]) expect(stored).not.toContain(s)
  })

  it('sorts by rating, filters by sector and text, and remembers the search', async () => {
    google.hasGoogleKey.mockReturnValue(true)
    google.findPlacesGoogle.mockResolvedValue([loddon, chivers, berkshire])
    osm.findPlaces.mockRejectedValue(new Error('busy'))
    render(<App />)
    await searchFor()
    await screen.findByText('2 results')

    await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'rating')
    expect(cardNames()[0]).toBe('The Berkshire Clinic')
    expect(screen.getByText(/Google ratings\. Ranked/)).toBeInTheDocument()
    expect(ratings.fetchRatings).not.toHaveBeenCalled()
    expect(JSON.parse(localStorage.getItem(STORE_KEY)!)).toMatchObject({ query: 'RG5 4NH', sort: 'rating' })

    await userEvent.click(screen.getByRole('button', { name: /^Private/ }))
    expect(cardNames()).toEqual(['The Berkshire Clinic'])
    await userEvent.click(screen.getByRole('button', { name: /^All/ }))
    await userEvent.type(screen.getByLabelText('Filter results'), 'chivers')
    expect(cardNames()).toEqual(['The Loddon Vale Practice'])
    await userEvent.type(screen.getByLabelText('Filter results'), 'zzz')
    expect(screen.getByText(/No gp \/ family doctor found/)).toBeInTheDocument()
  })

  it('falls back to OpenStreetMap when Google fails, and fetches ratings for it', async () => {
    google.hasGoogleKey.mockReturnValue(true)
    google.findPlacesGoogle.mockRejectedValue(new GoogleError('Google Places returned 403'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const kennet = makePlace({ name: 'Kennet Surgery', source: 'osm', doctors: ['Dr R Perry'] })
    const green = makePlace({ name: 'Green Road Surgery', source: 'osm' })
    osm.findPlaces.mockResolvedValue([kennet, green])
    ratings.fetchRatings.mockResolvedValue({ [green.id]: { stars: 4, count: 50, source: 'google' } })
    render(<App />)
    await userEvent.type(screen.getByLabelText(/Doctor or practice name/), 'perry')
    await searchFor()

    expect(await screen.findByText('1 result')).toBeInTheDocument()
    expect(warn).toHaveBeenCalled()
    await userEvent.clear(screen.getByLabelText(/Doctor or practice name/))
    await searchFor()
    await screen.findByText('2 results')
    await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'rating')
    await waitFor(() => expect(cardNames()[0]).toBe('Green Road Surgery'))
    expect(screen.getByText(/20 nearest places/)).toBeInTheDocument()
  })

  it('shows that ratings failed to load', async () => {
    google.hasGoogleKey.mockReturnValueOnce(false).mockReturnValue(true)
    osm.findPlaces.mockResolvedValue([makePlace({ source: 'osm' })])
    ratings.fetchRatings.mockRejectedValue(new Error('x'))
    render(<App />)
    await searchFor()
    await screen.findByText('1 result')
    await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'rating')
    expect(await screen.findByText(/couldn’t be loaded/)).toBeInTheDocument()
  })

  it('shows sample data when the live services are unreachable', async () => {
    geo.geocode.mockRejectedValue(new NetworkError())
    render(<App />)
    await searchFor('M1 1AE')
    expect(await screen.findByText('sample data')).toBeInTheDocument()
    expect(screen.getByText(/M1 area, Manchester \(sample\)/)).toBeInTheDocument()
  })

  it('shows an error for an unknown postcode, and other unexpected errors', async () => {
    geo.geocode.mockRejectedValueOnce(new Error('We couldn’t find “XX”.'))
    google.hasGoogleKey.mockReturnValue(true)
    google.findPlacesGoogle.mockRejectedValue('boom')
    render(<App />)
    await searchFor('XX')
    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t find')
    expect(screen.getByRole('heading', { name: 'Pick a type of care and a postcode' })).toBeInTheDocument()
    await searchFor()
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('boom'))
  })

  it('searches from the current location, selects from the map and opens details', async () => {
    geo.currentPosition.mockResolvedValue({ lat: 1, lon: 2 })
    geo.reverseGeocode.mockResolvedValue({ ...ORIGIN, label: 'Near RG5 4NH' })
    osm.findPlaces.mockResolvedValue([makePlace({ name: 'Kennet Surgery', source: 'osm' })])
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }))
    expect(await screen.findByText(/within 2 mi of Near RG5 4NH/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '1. Kennet Surgery' }))
    expect(screen.getAllByRole('listitem').find((li) => li.classList.contains('card'))).toHaveClass('on')

    await userEvent.click(screen.getByRole('button', { name: 'Kennet Surgery' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Kennet Surgery' })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('tab', { name: /Clinics/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: /Kennet Surgery/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('ignores a slower, older search', async () => {
    let first!: (p: Place[]) => void
    osm.findPlaces.mockReturnValueOnce(new Promise((r) => { first = r })).mockResolvedValueOnce([makePlace({ name: 'New' })])
    render(<App />)
    await searchFor()
    await userEvent.click(screen.getByRole('button', { name: 'Searching…' }))
    await userEvent.selectOptions(screen.getByLabelText('Within'), '5')
    // a second search while the first is pending
    screen.getByRole('button', { name: 'Searching…' }).closest('form')!.requestSubmit()
    await screen.findByText('1 result')
    first([makePlace({ name: 'Old' })])
    await new Promise((r) => setTimeout(r, 0))
    expect(cardNames()).toEqual(['New'])
  })

  it('restores the last search from storage', () => {
    localStorage.setItem(STORE_KEY, JSON.stringify({ query: 'LS1', specId: 'dentist', radius: 5, who: 'Smile', sort: 'name' }))
    render(<App />)
    expect(screen.getByLabelText('Postcode or town')).toHaveValue('LS1')
    expect(screen.getByLabelText('Looking for')).toHaveValue('dentist')
    expect(screen.getByLabelText('Within')).toHaveValue('5')
    localStorage.setItem(STORE_KEY, '{bad json')
  })
})
