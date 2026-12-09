import type { Place, PriceInfo } from '../types'

// Consultation prices. No free source of real clinic prices exists, so the app shows:
// 1. a price the listing itself states (OpenStreetMap charge/fee tags), labelled "listed";
// 2. in the preview, an invented sample price, labelled "sample";
// 3. otherwise, for private GPs, a typical UK range, labelled as an estimate, never as the clinic's price.
export const TYPICAL_PRIVATE_GP = {
  range: '\u00a340\u2013\u00a395',
  what: 'typical UK private GP fee for a short appointment',
  source: 'Which?, January 2026',
  url: 'https://www.which.co.uk/reviews/private-healthcare/article/private-gps-compared-aHUVt2O3vZcW',
}

// Where to confirm a price: the clinic's own site, or a best-match search for its fees page.
export function priceCheckUrl(p: Pick<Place, 'website' | 'address' | 'name'>): string {
  if (p.website) return p.website.startsWith('http') ? p.website : `https://${p.website}`
  const town = p.address.split(', ')[1] || ''
  return `https://duckduckgo.com/?q=${encodeURIComponent(`${p.name} ${town} private GP prices fees`)}`
}

// Returns { amount, kind: 'listed' | 'sample' | 'typical' } or null when no price applies.
export function priceFor(p: Place, specId: string, demo: boolean): PriceInfo | null {
  if (p.price) return { amount: p.price, kind: demo ? 'sample' : 'listed' }
  if (p.sector === 'private' && (specId === 'gp' || specId === 'any')) return { amount: TYPICAL_PRIVATE_GP.range, kind: 'typical' }
  return null
}
