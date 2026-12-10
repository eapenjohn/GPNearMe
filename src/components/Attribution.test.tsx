import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import Attribution from './Attribution'
import { OSM_COPYRIGHT, sourcesOf } from '../utils/attribution'
import { makePlace } from '../test/fixtures'

const g = makePlace({ id: 'google/1', source: 'google', osmUrl: '' })
const merged = makePlace({ id: 'google/2', source: 'google', osmUrl: 'https://www.openstreetmap.org/node/1' })
const o = makePlace({ id: 'node/1', source: 'osm' })

describe('sourcesOf', () => {
  it('tells Google listings, OSM listings and OSM details merged into Google apart', () => {
    expect(sourcesOf([g])).toEqual({ google: true, osm: false })
    expect(sourcesOf([merged])).toEqual({ google: true, osm: true })
    expect(sourcesOf([o])).toEqual({ google: false, osm: true })
    expect(sourcesOf([])).toEqual({ google: false, osm: false })
  })
})

describe('Attribution', () => {
  it('shows the exact "Google Maps" text, untranslated, for Google data', () => {
    render(<Attribution places={[g]} />)
    const el = screen.getByText('Google Maps')
    expect(el).toHaveAttribute('translate', 'no')
    expect(screen.queryByText(/OpenStreetMap/)).toBeNull()
  })

  it('credits OpenStreetMap and the ODbL, alongside Google when merged', () => {
    const { unmount } = render(<Attribution places={[merged]} />)
    expect(screen.getByText('Google Maps')).toBeInTheDocument()
    expect(screen.getByText(/Some details/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /OpenStreetMap contributors, ODbL/ })).toHaveAttribute('href', OSM_COPYRIGHT)
    unmount()
    render(<Attribution places={[o]} />)
    expect(screen.queryByText('Google Maps')).toBeNull()
    expect(screen.queryByText(/Some details/)).toBeNull()
    expect(screen.getByRole('link', { name: /OpenStreetMap contributors/ })).toBeInTheDocument()
  })

  it('shows nothing for sample data or no listings', () => {
    const { container, rerender } = render(<Attribution places={[g]} demo />)
    expect(container).toBeEmptyDOMElement()
    rerender(<Attribution places={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
