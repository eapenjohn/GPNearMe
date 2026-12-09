import type { Place, Rating, SortKey } from '../types'
import { priceCheckUrl, priceFor, TYPICAL_PRIVATE_GP } from '../services/pricing'
import { siteUrl } from '../utils/results'
import { SECTOR_LABEL } from '../utils/format'
import Phone from './Phone'
import RatingBadge from './RatingBadge'

export interface ResultCardProps {
  place: Place
  index: number
  selected: boolean
  rating: Rating | null
  sort: SortKey
  specId: string
  demo: boolean
  onSelect: (id: string) => void
  onOpen: (place: Place, doctor?: string) => void
}

export default function ResultCard({ place: p, index, selected, rating, sort, specId, demo, onSelect, onOpen }: ResultCardProps) {
  const pr = priceFor(p, specId, demo)
  return (
    <li data-id={p.id} className={`card ${selected ? 'on' : ''}`} onClick={() => onSelect(p.id)}>
      <span className={`num ${p.sector}`}>{index + 1}</span>
      <div className="body">
        <div className="head">
          <h3><button type="button" className="namelink" onClick={() => onOpen(p)}>{p.name}</button></h3>
          <span className="dist">{p.distanceMi.toFixed(1)} mi</span>
        </div>
        <p className="meta">
          {rating ? <RatingBadge rating={rating} /> : sort === 'rating' && <span className="rating none-yet">No rating</span>}
          <span className={`badge ${p.sector}`}>{SECTOR_LABEL[p.sector]}</span>
          {p.speciality && <span className="spec">{p.speciality}</span>}
          {p.wheelchair === 'yes' && <span className="spec">Step-free access</span>}
        </p>
        {pr && (
          <p className={`price ${pr.kind}`}>
            <b>{pr.amount}</b>{' '}
            <span>{pr.kind === 'listed' ? 'listed price' : pr.kind === 'sample' ? 'sample price, invented for the preview' : <>estimate: {TYPICAL_PRIVATE_GP.what}, not this clinic&rsquo;s price</>}</span>{' '}
            <a href={priceCheckUrl(p)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>Check price</a>
          </p>
        )}
        {p.doctors.length > 0 && (
          <div className="doctors">
            <p className="doctors-label">{p.doctors.length === 1 ? 'Doctor' : `${p.doctors.length} doctors`} at this clinic</p>
            <ul className="docs">
              {p.doctors.map((d) => {
                const r = p.doctorRatings?.[d]
                return (
                  <li key={d}>
                    <button type="button" className="namelink" onClick={() => onOpen(p, d)}>{d}</button>
                    {r && <span className="doc-rating"> &#9733; {r.stars.toFixed(1)} ({r.count})</span>}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        {p.address && <p className="addr">{p.address}</p>}
        {p.hours && <p className="hours">Hours: {p.hours}</p>}
        <p className="links">
          <Phone place={p} demo={demo} />
          {p.website && <a href={siteUrl(p.website)} target="_blank" rel="noreferrer">Website</a>}
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`} target="_blank" rel="noreferrer">Directions</a>
          {p.googleUrl && <a href={p.googleUrl} target="_blank" rel="noreferrer">Google Maps</a>}
          {p.osmUrl && <a href={p.osmUrl} target="_blank" rel="noreferrer">Map details</a>}
        </p>
      </div>
    </li>
  )
}
