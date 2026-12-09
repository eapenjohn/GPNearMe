import { useEffect, useRef, useState } from 'react'
import Phone from './Phone.jsx'
import { priceCheckUrl, TYPICAL_PRIVATE_GP } from './pricing.js'

// Review sites have no free, keyless APIs, so each link opens that site's page for the
// practice or doctor. Where the address can be built (nhs.uk from an ODS code, Google Maps
// from name and address) it is used directly. Otherwise the link goes through DuckDuckGo's
// "\" shortcut, which jumps straight to the top matching page on that site.
const jump = (site, q) => `https://duckduckgo.com/?q=${encodeURIComponent(`\\ site:${site} ${q}`)}`

function portals(place, doctor) {
  const who = doctor || place.name
  // town only (address is "street, town, postcode"): street numbers make site searches too narrow
  const parts = place.address.split(', ')
  const area = parts.length > 1 ? parts[1] : ''
  const list = [
    { name: 'Google reviews', what: 'Star ratings and patient comments on Google Maps', url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.address}`)}` },
    place.ods
      ? { name: 'NHS website', what: 'Ratings and reviews on the practice\u2019s nhs.uk page', url: `https://www.nhs.uk/services/a/a/${encodeURIComponent(place.ods)}/ratings-and-reviews`, direct: true }
      : { name: 'NHS website', what: 'Ratings and reviews for NHS GP surgeries, dentists and hospitals', url: jump('nhs.uk/services', `"${place.name}" ${area} ratings and reviews`) },
    { name: 'Care Quality Commission', what: 'Official inspection rating (England): Outstanding to Inadequate', url: jump('cqc.org.uk/location', `"${place.name}" ${area}`) },
    { name: 'Doctify', what: 'Verified patient reviews, mostly private doctors and clinics', url: jump('doctify.com', `"${who}" ${area}`) },
    { name: 'iWantGreatCare', what: 'Reviews of individual doctors, nurses and services', url: jump('iwantgreatcare.org', `"${who}" ${area}`) },
  ]
  list[0].direct = true
  if (place.sector === 'private') list.push({ name: 'Trustpilot', what: 'Customer reviews, common for private clinic groups', url: jump('trustpilot.com/review', `"${place.name}"`) })
  if (doctor) list.push({ name: 'GMC medical register', what: 'Check the doctor is registered and licensed to practise in the UK', url: 'https://www.gmc-uk.org/registration-and-licensing/the-medical-register', direct: true })
  return list
}

const SECTOR = { nhs: 'an NHS', 'likely-nhs': 'a (most likely NHS)', private: 'a private', unknown: 'a' }

function describe(place, spec, doctor) {
  const noun = /^[A-Z]{2}/.test(spec.noun) ? spec.noun : spec.noun.toLowerCase()
  const kind = place.speciality ? `${place.speciality} service` : noun
  const s = []
  if (doctor) s.push(`${doctor} is listed at ${place.name}, ${SECTOR[place.sector]} ${kind}.`)
  else s.push(`${place.name} is ${SECTOR[place.sector]} ${kind}${place.address ? ` at ${place.address}` : ''}.`)
  s.push(`It is ${place.distanceMi.toFixed(1)} miles from your search location.`)
  if (place.description) s.push(place.description)
  if (place.hours) s.push(`Opening hours: ${place.hours}.`)
  if (place.wheelchair === 'yes') s.push('The entrance is listed as step-free.')
  if (!doctor && place.doctors.length) s.push(`Doctors listed here: ${place.doctors.join(', ')}.`)
  if (place.sector === 'likely-nhs') s.push('Nearly all UK GP practices are NHS-funded, but this listing does not say so directly.')
  return s.join(' ')
}

// Invented sample reviews, shown only with sample data.
const LINES = [
  [5, 'Easy to get an appointment and the receptionist was very helpful.'],
  [4, 'Thorough and kind, though I waited 20 minutes past my slot.'],
  [5, 'Listened properly and explained everything clearly.'],
  [3, 'Good care once seen, but the phone line is always busy in the morning.'],
  [4, 'Clean, calm waiting room and a quick referral.'],
  [2, 'Hard to book online and the follow-up call never came.'],
]
function sampleReviews(seedText) {
  let s = 0
  for (const c of seedText) s = (s * 31 + c.charCodeAt(0)) >>> 0
  const pick = (n) => (s = (s * 1664525 + 1013904223) >>> 0) % n
  const pool = [...LINES]
  return ['Google reviews', 'NHS website', 'Doctify'].map((site) => {
    const [stars, text] = pool.splice(pick(pool.length), 1)[0]
    return { site, stars, text, count: 8 + pick(140) }
  })
}

const Stars = ({ n }) => <span className="stars" aria-label={`${n} out of 5 stars`}>{'★'.repeat(n)}<i>{'★'.repeat(5 - n)}</i></span>

// Other places in the loaded results linked to this doctor or practice:
// - a doctor: every listing that names the same doctor;
// - a practice: listings with the same operator/brand, or the same name less "(Branch)" etc.
const baseName = (n) => n.toLowerCase().replace(/\s*\((branch|site|annex)[^)]*\)\s*$/, '').replace(/\s+(branch|site)$/, '').trim()
function relatedClinics(place, doctor, all) {
  if (doctor) return all.filter((p) => p.doctors.includes(doctor))
  const op = place.operator.toLowerCase()
  return all.filter((p) => p.id !== place.id && ((op && p.operator.toLowerCase() === op) || baseName(p.name) === baseName(place.name)))
}

export default function Details({ open, onClose, spec, demo, rating, price, all = [], radiusMi, onOpen }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
    d.scrollTop = 0
  }, [open])

  const place = open?.place, doctor = open?.doctor
  return (
    <dialog ref={ref} className="details" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="details-title">
      {place && (
        <Panel key={place.id + (doctor || '')} {...{ place, doctor, onClose, spec, demo, rating, price, all, radiusMi, onOpen }} />
      )}
    </dialog>
  )
}

const TABS = [['overview', 'Overview'], ['clinics', 'Clinics'], ['reviews', 'Reviews']]

function Panel({ place, doctor, onClose, spec, demo, rating, price, all, radiusMi, onOpen }) {
  const [tab, setTab] = useState('overview')
  const links = portals(place, doctor)
  const linkFor = (site) => links.find((l) => l.name === site)
  const related = relatedClinics(place, doctor, all)
  const clinics = (doctor ? related : [place, ...related]).sort((a, b) => a.distanceMi - b.distanceMi)
  const onKey = (e) => {
    const i = TABS.findIndex(([id]) => id === tab)
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (n) { e.preventDefault(); setTab(TABS[(i + n + TABS.length) % TABS.length][0]); e.currentTarget.parentElement.querySelector('[aria-selected="true"]')?.focus() }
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
                {price.kind === 'listed' && 'as stated in this clinic\u2019s public listing. Prices change, so confirm before booking.'}
                {price.kind === 'sample' && 'is a sample price, invented for the preview.'}
                {price.kind === 'typical' && <>is the {TYPICAL_PRIVATE_GP.what} (<a href={TYPICAL_PRIVATE_GP.url} target="_blank" rel="noreferrer">{TYPICAL_PRIVATE_GP.source}</a>). It is an estimate, not this clinic&rsquo;s price; in-person and London visits often cost more.</>}
              </p>
              <p><a href={priceCheckUrl(place)} target="_blank" rel="noreferrer">{place.website ? 'Check prices on the clinic\u2019s website' : 'Find this clinic\u2019s prices'} &#8599;</a></p>
            </section>
          )}
          <section className="contactbox">
            <h3>Contact the practice</h3>
            <p className="contact">
              <Phone place={place} demo={demo} label="Reception and admin" />
              {place.website && <a href={place.website.startsWith('http') ? place.website : `https://${place.website}`} target="_blank" rel="noreferrer">Practice website &#8599;</a>}
            </p>
            <p className="muted">{demo ? 'This is a sample number from a range reserved for fiction, so it doesn\u2019t connect to anyone.' : place.phone ? 'The number comes from the practice\u2019s public listing. Reception teams handle appointments, prescriptions and admin queries.' : 'This listing has no phone number.'}</p>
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
                    <a className="review" href={linkFor(r.site).url} target="_blank" rel="noreferrer">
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
            <p className="muted">Each link opens {doctor ? 'this doctor\u2019s' : 'this practice\u2019s'} page on that site in a new tab. Links marked &ldquo;best match&rdquo; jump to the top search result on that site, so check the name when it opens.</p>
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
