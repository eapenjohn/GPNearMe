// Reception / admin phone for a clinic. Uses the listing's own number (OpenStreetMap phone or
// contact:phone). With no number, links to the clinic's website or a search for its contact details.
const first = (s) => s.split(/[;,]/)[0].trim()
const tel = (s) => 'tel:' + first(s).replace(/[^\d+]/g, '')

function contactSearchUrl(p) {
  if (p.website) return p.website.startsWith('http') ? p.website : `https://${p.website}`
  const town = p.address.split(', ')[1] || ''
  return `https://duckduckgo.com/?q=${encodeURIComponent(`${p.name} ${town} phone number contact`)}`
}

export default function Phone({ place, demo, label = 'Reception' }) {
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
