import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ResultCard from './ResultCard'
import RadarMap from './RadarMap'
import SearchForm from './SearchForm'
import SortNote from './SortNote'
import ResultsHeader from './ResultsHeader'
import Phone from './Phone'
import NoResults from './NoResults'
import DetailsDialog from './details/DetailsDialog'
import { GP, makePlace, ORIGIN } from '../test/fixtures'
import type { Rating } from '../types'

const google: Rating = { stars: 3, count: 2, source: 'google', url: 'https://maps.google.com/?cid=9' }

describe('ResultCard', () => {
  const card = (over = {}) => {
    const onSelect = vi.fn(), onOpen = vi.fn()
    const place = makePlace({
      name: 'Dr L Chivers - the Loddon Vale Practice', phone: '0118 969 0160', website: 'lv.example', hours: 'Mon 9-5',
      wheelchair: 'yes', speciality: 'general', doctors: ['Dr L Chivers'], googleUrl: 'g', osmUrl: 'o', ...over,
    })
    render(<ol><ResultCard place={place} index={2} selected={false} rating={google} sort="distance" specId="gp" demo={false} onSelect={onSelect} onOpen={onOpen} /></ol>)
    return { place, onSelect, onOpen }
  }

  it('shows the listing, its rating and links', () => {
    card()
    expect(screen.getByText('3')).toHaveClass('num')
    expect(screen.getByText(/2 Google reviews/)).toBeInTheDocument()
    expect(screen.getByText('NHS (likely)')).toBeInTheDocument()
    expect(screen.getByText('Step-free access')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Call .* on 0118 969 0160/ })).toHaveAttribute('href', 'tel:01189690160')
    expect(screen.getByRole('link', { name: 'Website' })).toHaveAttribute('href', 'https://lv.example')
    expect(screen.getByRole('link', { name: 'Google Maps' })).toHaveAttribute('href', 'g')
    expect(screen.getByRole('link', { name: 'Map details' })).toHaveAttribute('href', 'o')
    expect(screen.getByText('Hours: Mon 9-5')).toBeInTheDocument()
  })

  it('opens the practice or a doctor, and selects on click', async () => {
    const { place, onSelect, onOpen } = card()
    await userEvent.click(screen.getByRole('button', { name: 'Dr L Chivers' }))
    expect(onOpen).toHaveBeenCalledWith(place, 'Dr L Chivers')
    await userEvent.click(screen.getByRole('button', { name: place.name }))
    expect(onOpen).toHaveBeenLastCalledWith(place)
    expect(onSelect).toHaveBeenCalledWith(place.id)
  })

  it('shows an estimate for private GPs and "No rating" when sorting by rating', () => {
    render(<ol><ResultCard place={makePlace({ sector: 'private' })} index={0} selected rating={null} sort="rating" specId="gp" demo={false} onSelect={vi.fn()} onOpen={vi.fn()} /></ol>)
    expect(screen.getByText('No rating')).toBeInTheDocument()
    expect(screen.getByText(/estimate:/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Find contact number ↗' })).toBeInTheDocument()
  })

  it('labels listed and sample prices and sample ratings', () => {
    const { unmount } = render(<ol><ResultCard place={makePlace({ price: '£60' })} index={0} selected={false} rating={{ stars: 4, count: 1, source: 'sample' }} sort="distance" specId="gp" demo onSelect={vi.fn()} onOpen={vi.fn()} /></ol>)
    expect(screen.getByText(/sample price/)).toBeInTheDocument()
    expect(screen.getByText(/1 sample review\)/)).toBeInTheDocument()
    unmount()
    render(<ol><ResultCard place={makePlace({ price: '£60' })} index={0} selected={false} rating={null} sort="distance" specId="gp" demo={false} onSelect={vi.fn()} onOpen={vi.fn()} /></ol>)
    expect(screen.getByText('listed price')).toBeInTheDocument()
  })
})

describe('Phone', () => {
  it('links to the website when there is no number, and tags sample numbers', () => {
    const { unmount } = render(<Phone place={makePlace({ website: 'a.com' })} demo={false} />)
    expect(screen.getByRole('link')).toHaveTextContent('Contact via website')
    unmount()
    render(<Phone place={makePlace({ phone: '01632 960123' })} demo />)
    expect(screen.getByText('sample number')).toBeInTheDocument()
  })
})

describe('RadarMap', () => {
  it('renders nothing without an origin', () => {
    const { container } = render(<RadarMap origin={null} places={[]} radiusMi={2} onSelect={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('plots pins that can be chosen by mouse or keyboard', async () => {
    const onSelect = vi.fn()
    const places = [makePlace({ name: 'A', lat: ORIGIN.lat, lon: ORIGIN.lon }), makePlace({ name: 'B' })]
    const { container } = render(<RadarMap origin={ORIGIN} places={places} radiusMi={2} selectedId={places[1].id} onSelect={onSelect} />)
    expect(screen.getByRole('img')).toHaveAccessibleName('Map of 2 results within 2 miles')
    expect(container.querySelector('.leader')).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: '1. A' }))
    fireEvent.keyDown(screen.getByRole('button', { name: '2. B' }), { key: 'Enter' })
    fireEvent.keyDown(screen.getByRole('button', { name: '2. B' }), { key: 'x' })
    expect(onSelect.mock.calls).toEqual([[places[0].id], [places[1].id]])
  })
})

describe('SearchForm', () => {
  it('reports changes and submits', async () => {
    const props = {
      specId: 'gp', onSpecId: vi.fn(), who: '', onWho: vi.fn(), query: '', onQuery: vi.fn(),
      radius: 2, onRadius: vi.fn(), loading: false, onSearch: vi.fn(), onSearchHere: vi.fn(),
    }
    const { rerender } = render(<SearchForm {...props} />)
    await userEvent.selectOptions(screen.getByLabelText('Looking for'), 'dentist')
    await userEvent.selectOptions(screen.getByLabelText('Within'), '5')
    await userEvent.type(screen.getByLabelText(/Doctor or practice name/), 'P')
    await userEvent.type(screen.getByLabelText('Postcode or town'), 'R{Enter}')
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }))
    expect(props.onSpecId).toHaveBeenCalledWith('dentist')
    expect(props.onRadius).toHaveBeenCalledWith(5)
    expect(props.onWho).toHaveBeenCalledWith('P')
    expect(props.onQuery).toHaveBeenCalledWith('R')
    expect(props.onSearch).toHaveBeenCalledTimes(1)
    expect(props.onSearchHere).toHaveBeenCalledTimes(1)
    rerender(<SearchForm {...props} loading />)
    expect(screen.getByRole('button', { name: 'Searching…' })).toBeDisabled()
  })
})

describe('SortNote', () => {
  it.each([
    [{ demo: true }, 'invented sample ratings'],
    [{ hasKey: false }, 'need a Google Places API key'],
    [{ source: 'google' as const }, 'Google ratings. Ranked'],
    [{ status: 'loading' as const }, 'Loading Google ratings'],
    [{ status: 'error' as const }, 'couldn’t be loaded'],
    [{}, 'Google ratings for the 20 nearest'],
  ])('%o explains the ratings', (over, text) => {
    render(<SortNote demo={false} hasKey source="osm" status="done" {...over} />)
    expect(screen.getByText(new RegExp(text))).toBeInTheDocument()
  })
})

describe('ResultsHeader and NoResults', () => {
  it('shows counts and reports filter changes', async () => {
    const onSector = vi.fn(), onText = vi.fn(), onSort = vi.fn()
    render(<ResultsHeader count={1} specLabel="GP" searchedWho="Patel" radius={2} originLabel="RG5" counts={{ all: 3, nhs: 2, private: 1 }}
      sector="all" onSector={onSector} text="" onText={onText} sort="distance" onSort={onSort} />)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('1 resultGP matching “Patel” within 2 mi of RG5')
    await userEvent.click(screen.getByRole('button', { name: 'Private 1' }))
    await userEvent.type(screen.getByLabelText('Filter results'), 'k')
    await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'rating')
    expect(onSector).toHaveBeenCalledWith('private')
    expect(onText).toHaveBeenCalledWith('k')
    expect(onSort).toHaveBeenCalledWith('rating')
  })

  it('suggests what to try when nothing is found', () => {
    render(<NoResults specLabel="GP" searchedWho="Patel" />)
    expect(screen.getByText(/No gp found matching/)).toBeInTheDocument()
    expect(screen.getByText(/Try part of the name/)).toBeInTheDocument()
  })
})

describe('DetailsDialog', () => {
  const practice = makePlace({ name: 'Loddon Vale Practice', operator: 'LV', doctors: ['Dr L Chivers'], phone: '0118 1', website: 'lv.example', sector: 'private' })
  const branch = makePlace({ name: 'Loddon Vale Practice (Branch)', distanceMi: 0.05 })
  const base = { onClose: vi.fn(), spec: GP, demo: false, rating: google, price: null, all: [practice, branch], radiusMi: 2, onOpen: vi.fn() }

  it('stays closed with nothing to show', () => {
    render(<DetailsDialog {...base} open={null} />)
    expect(screen.queryByRole('heading')).toBeNull()
  })

  it('shows the overview, clinics and reviews tabs for a practice', async () => {
    render(<DetailsDialog {...base} price={{ amount: '£40–£95', kind: 'typical' }} open={{ place: { ...practice, source: 'google' } }} />)
    expect(screen.getByText('Google Maps', { selector: '.google-attribution' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Loddon Vale Practice' })).toBeInTheDocument()
    expect(screen.getByText(/3.0/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open on Google Maps' })).toHaveAttribute('href', google.url)
    expect(screen.getByText(/is the typical UK private GP fee/)).toBeInTheDocument()
    expect(screen.getByText(/number comes from the practice/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Clinics' }))
    expect(screen.getByRole('heading', { name: 'This clinic and its branches' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Loddon Vale Practice \(Branch\)/ }))
    expect(base.onOpen).toHaveBeenCalledWith({ place: branch })

    fireEvent.keyDown(screen.getByRole('tab', { name: /Clinics/ }), { key: 'ArrowRight' })
    expect(screen.getByRole('heading', { name: 'Read reviews and ratings' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Trustpilot/ })).toBeInTheDocument()
    fireEvent.keyDown(screen.getByRole('tab', { name: /Reviews/ }), { key: 'ArrowLeft' })
    fireEvent.keyDown(screen.getByRole('tab', { name: /Clinics/ }), { key: 'Tab' })
    expect(screen.getByRole('tab', { name: /Clinics/ })).toHaveAttribute('aria-selected', 'true')
  })

  it('shows a doctor, with sample reviews in the preview', async () => {
    render(<DetailsDialog {...base} demo rating={{ stars: 4, count: 3, source: 'sample' }} price={{ amount: '£60', kind: 'sample' }} open={{ place: practice, doctor: 'Dr L Chivers' }} />)
    expect(screen.getByRole('heading', { name: 'Dr L Chivers' })).toBeInTheDocument()
    expect(screen.getByText(/rating is for the practice/)).toBeInTheDocument()
    expect(screen.getByText(/invented for the preview\)/)).toBeInTheDocument()
    expect(screen.getByText(/is a sample price/)).toBeInTheDocument()
    expect(screen.getByText(/reserved for fiction/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: /Clinics/ }))
    expect(screen.getByRole('heading', { name: 'Clinics where Dr L Chivers practises' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Search the web for Dr L Chivers/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: /Reviews/ }))
    expect(screen.getByText(/Sample reviews: invented/)).toBeInTheDocument()
    expect(screen.getAllByText(/^Sample review \d$/)).toHaveLength(3)
    expect(screen.queryByText('Google Maps', { selector: '.google-attribution' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Where real reviews live' })).toBeInTheDocument()
  })

  it('handles a listed price, no phone and a lone clinic, and closes', async () => {
    const lone = makePlace({ name: 'Solo' })
    render(<DetailsDialog {...base} rating={null} all={[lone]} price={{ amount: '£50', kind: 'listed' }} open={{ place: lone }} />)
    expect(screen.getByText(/as stated in this clinic/)).toBeInTheDocument()
    expect(screen.getByText('This listing has no phone number.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clinics' }))
    expect(screen.getByText('No other branches were found nearby.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(base.onClose).toHaveBeenCalled()
  })

  it('closes when the backdrop is clicked or it is closed from outside', () => {
    const onClose = vi.fn()
    const { rerender, container } = render(<DetailsDialog {...base} onClose={onClose} open={{ place: practice }} />)
    const dialog = container.querySelector('dialog')!
    fireEvent.click(dialog)
    expect(onClose).toHaveBeenCalledTimes(1)
    rerender(<DetailsDialog {...base} onClose={onClose} open={null} />)
    expect(dialog).not.toHaveAttribute('open')
  })
})
