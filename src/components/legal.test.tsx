import { describe, expect, it } from 'vitest'
import { act, render, renderHook, screen } from '@testing-library/react'
import LegalPage, { CONTACT } from './LegalPage'
import SafetyNote from './SafetyNote'
import Footer from './Footer'
import { pageFromHash, useHashPage } from '../hooks/useHashPage'

describe('pageFromHash', () => {
  it('maps known hashes to pages and anything else to the search page', () => {
    expect(pageFromHash('#privacy')).toBe('privacy')
    expect(pageFromHash('#/terms')).toBe('terms')
    expect(pageFromHash('')).toBeNull()
    expect(pageFromHash('#')).toBeNull()
    expect(pageFromHash('#other')).toBeNull()
  })
})

describe('useHashPage', () => {
  it('follows hash changes', () => {
    location.hash = ''
    const { result } = renderHook(() => useHashPage())
    expect(result.current).toBeNull()
    act(() => {
      location.hash = '#terms'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(result.current).toBe('terms')
    act(() => {
      location.hash = ''
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(result.current).toBeNull()
  })
})

describe('LegalPage', () => {
  it('privacy policy names every data recipient and the local storage', () => {
    render(<LegalPage page="privacy" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeInTheDocument()
    const text = document.body.textContent ?? ''
    for (const s of ['postcodes.io', 'Google Places', 'Overpass', 'no cookies', 'local storage', CONTACT]) expect(text).toContain(s)
    expect(screen.getByRole('link', { name: /Back to search/ })).toHaveAttribute('href', '#')
  })

  it('terms say it is not medical advice and data is from third parties', () => {
    render(<LegalPage page="terms" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of use' })).toBeInTheDocument()
    const text = document.body.textContent ?? ''
    expect(text).toContain('does not give medical advice')
    expect(text).toContain('not part of the NHS')
    expect(text).toContain('NHS (likely)')
  })
})

describe('SafetyNote', () => {
  it('gives the emergency numbers as call links', () => {
    render(<SafetyNote />)
    expect(screen.getByRole('note')).toHaveTextContent('This is not medical advice')
    expect(screen.getByRole('link', { name: '999' })).toHaveAttribute('href', 'tel:999')
    expect(screen.getByRole('link', { name: '111' })).toHaveAttribute('href', 'tel:111')
  })
})

describe('Footer', () => {
  it('links to the legal pages and explains storage', () => {
    render(<Footer source="osm" />)
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '#privacy')
    expect(screen.getByRole('link', { name: 'Terms of use' })).toHaveAttribute('href', '#terms')
    expect(screen.getByText(/No cookies or trackers/)).toBeInTheDocument()
    expect(screen.getByText(/not part of, or endorsed by, the NHS/)).toBeInTheDocument()
  })
})
