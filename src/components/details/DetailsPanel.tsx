import { useState, type KeyboardEvent } from 'react'
import type { DetailTarget, Place, PriceInfo, Rating, Specialty } from '../../types'
import { priceCheckUrl, TYPICAL_PRIVATE_GP } from '../../services/pricing'
import { siteUrl } from '../../utils/results'
import Phone from '../Phone'
import SafetyNote from '../SafetyNote'
import Stars from './Stars'
import { describe, portals, relatedClinics, sampleReviews } from './content'

type Tab = 'overview' | 'clinics' | 'reviews'
const TABS: [Tab, string][] = [['overview', 'Overview'], ['clinics', 'Clinics'], ['reviews', 'Reviews']]

export interface DetailsPanelProps {
  place: Place
  doctor?: string
  onClose: () => void
  spec: Specialty
  demo: boolean
  rating: Rating | null
  price: PriceInfo | null
  all: Place[]
  radiusMi: number
  onOpen: (d: DetailTarget) => void
}

export default function DetailsPanel({ place, doctor, onClose, spec, demo, rating, price, all, radiusMi, onOpen }: DetailsPanelProps) {
  const [tab, setTab] = useState<Tab>('overview')
  const links = portals(place, doctor)
  const linkFor = (site: string) => links.find((l) => l.name === site)?.url
  const related = relatedClinics(place, doctor, all)
  const clinics = (doctor ? related : [place, ...related]).sort((a, b) => a.distanceMi - b.distanceMi)
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = TABS.findIndex(([id]) => id === tab)
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!n) return
    e.preventDefault()
    setTab(TABS[(i + n + TABS.length) % TABS.length][0])
    e.currentTarget.parentElement?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus()
  }

  return (
    <div className="details-body">
      <button className="close" type="button" onClick={onClose} aria-label="Close">&times;</button>
      <p className="kicker">{doctor ? place.name : spec.label}</p>
      <h2 id="details-title">{doctor || place.name}</h2>
      {rating && (
        <p className="overall">
          <Stars n={Math.round(rating.stars)} /> <b>{rating.stars.toFixed(1)}</b> from {rating.count} {rating.source === 'sample' ? 'sample' : 'Google'} review{rating.count === 1 ? '' : 's'}
          {rating.source === 'sample' ? <span className="muted"> (invented for the preview)</span>
            : rating.url && <> &middot; <a href={rating.url} target="_blank" rel="noreferrer">Open on Google Maps</a></>}
          {doctor && <span className="muted"> &middot; rating is for the practice</span>}
        </p>
      )}

      <SafetyNote />

      <div className="tabs" role="tablist" aria-label="Details sections">
        {TABS.map(([id, label]) => (
          <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls={`pane-${id}`}
            tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)} onKeyDown={onKey}>
            {label}{id === 'clinics' && <span className="count">{clinics.length}</span>}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="pane" role="tabpanel" id="pane-overview" aria-labelledby="tab-overview">
          <p className="desc">{describe(place, spec, doctor)}</p>
          {price && (
            <section className={`pricebox ${price.kind}`}>
              <h3>Consultation price</h3>
              <p><b>{price.amount}</b>{' '}
                {price.kind === 'listed' && 'as stated in this clinic’s public listing. Prices change, so confirm before booking.'}
                {price.kind === 'sample' && 'is a sample price, invented for the preview.'}
                {price.kind === 'typical' && <>is the {TYPICAL_PRIVATE_GP.what} (<a href={TYPICAL_PRIVATE_GP.url} target="_blank" rel="noreferrer">{TYPICAL_PRIVATE_GP.source}</a>). It is an estimate, not this clinic&rsquo;s price; in-person and London visits often cost more.</>}
              </p>
              <p><a href={priceCheckUrl(place)} target="_blank" rel="noreferrer">{place.website ? 'Check prices on the clinic’s website' : 'Find this clinic’s prices'} &#8599;</a></p>
            </section>
          )}
          <section className="contactbox">
            <h3>Contact the practice</h3>
            <p className="contact">
              <Phone place={place} demo={demo} label="Reception and admin" />
              {place.website && <a href={siteUrl(place.website)} target="_blank" rel="noreferrer">Practice website &#8599;</a>}
            </p>
            <p className="muted">{demo ? 'This is a sample number from a range reserved for fiction, so it doesn’t connect to anyone.' : place.phone ? 'The number comes from the practice’s public listing. Reception teams handle appointments, prescriptions and admin queries.' : 'This listing has no phone number.'}</p>
          </section>
          <p className="muted">See the <button type="button" className="inline-tab" onClick={() => setTab('clinics')}>Clinics</button> and <button type="button" className="inline-tab" onClick={() => setTab('reviews')}>Reviews</button> tabs for more.</p>
        </div>
      )}

      {tab === 'clinics' && (
        <div className="pane" role="tabpanel" id="pane-clinics" aria-labelledby="tab-clinics">
          <h3>{doctor ? `Clinics where ${doctor} practises` : 'This clinic and its branches'}</h3>
          <ul className="clinics">
            {clinics.map((c) => (
              <li key={c.id}>
                <div className={`clinic ${c.id === place.id ? 'here' : ''}`}>
                  <button type="button" onClick={() => onOpen({ place: c })} aria-current={c.id === place.id ? 'true' : undefined}>
                    <span className="c-head"><strong>{c.name}</strong><span className="c-dist">{c.distanceMi.toFixed(1)} mi</span></span>
                    <span className="muted">{c.address || 'Address not listed'}</span>
                    {c.id === place.id && <span className="c-here">{doctor ? 'Opened from here' : 'This clinic'}</span>}
                  </button>
                  <Phone place={c} demo={demo} />
                </div>
              </li>
            ))}
          </ul>
          {!doctor && clinics.length === 1 && <p className="muted">No other branches were found nearby.</p>}
          <p className="muted">
            {doctor
              ? `Based on the listings found in this search (within ${radiusMi} mi) that name ${doctor}. They may also practise elsewhere, and listings rarely name every doctor. `
              : `Branches are listings within ${radiusMi} mi run by the same organisation or sharing this name. There may be more further away. `}
            {doctor && <a href={`https://duckduckgo.com/?q=${encodeURIComponent(`"${doctor}" clinic UK`)}`} target="_blank" rel="noreferrer">Search the web for {doctor} &#8599;</a>}
          </p>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="pane" role="tabpanel" id="pane-reviews" aria-labelledby="tab-reviews">
          {demo && (
            <section className="samples">
              <p className="sample-note">Sample reviews: invented to show the layout, not real patient feedback.</p>
              <ul>
                {sampleReviews(place.id + (doctor || '')).map((r) => (
                  <li key={r.site}>
                    <a className="review" href={linkFor(r.site)} target="_blank" rel="noreferrer">
                      <span className="rv-head"><strong>{r.site}</strong> <Stars n={r.stars} /> <span className="muted">{r.count} reviews</span><span className="go" aria-hidden="true">Open &#8599;</span></span>
                      <span className="rv-text">&ldquo;{r.text}&rdquo;</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h3>{demo ? 'Where real reviews live' : 'Read reviews and ratings'}</h3>
            <p className="muted">Each link opens {doctor ? 'this doctor’s' : 'this practice’s'} page on that site in a new tab. Links marked &ldquo;best match&rdquo; jump to the top search result on that site, so check the name when it opens.</p>
            <ul className="portals">
              {links.map((p) => (
                <li key={p.name}>
                  <a href={p.url} target="_blank" rel="noreferrer">
                    <strong>{p.name} <span aria-hidden="true">&#8599;</span></strong>
                    <span>{p.what}{!p.direct && <em> &middot; best match</em>}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
