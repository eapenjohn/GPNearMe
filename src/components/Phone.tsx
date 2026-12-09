// Reception / admin phone for a clinic. Uses the listing's own number. With no number, links to
// the clinic's website or a search for its contact details.
import type { Place } from '../types'
import { contactSearchUrl, firstPhone as first, tel } from '../utils/format'

export interface PhoneProps {
  place: Place
  demo: boolean
  label?: string
}

export default function Phone({ place, demo, label = 'Reception' }: PhoneProps) {
  if (!place.phone) {
    return (
      <a className="phone missing" href={contactSearchUrl(place)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
        {place.website ? 'Contact via website' : 'Find contact number'} &#8599;
      </a>
    )
  }
  return (
    <span className="phone">
      <a href={tel(place.phone)} onClick={(e) => e.stopPropagation()} aria-label={`Call ${place.name} ${label.toLowerCase()} on ${first(place.phone)}`}>
        <span aria-hidden="true">&#9742;</span> {label}: {first(place.phone)}
      </a>
      {demo && <span className="sample-tag">sample number</span>}
    </span>
  )
}
