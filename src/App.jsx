import { useEffect, useMemo, useRef, useState } from 'react'
import { SPECIALTIES, RADII_MI } from './specialties.js'
import { geocode, currentPosition, reverseGeocode, findPlaces, NetworkError } from './api.js'
import { demoOrigin, demoPlaces } from './demo.js'
import RadarMap from './RadarMap.jsx'
import Details from './Details.jsx'
import Phone from './Phone.jsx'
import { priceFor, priceCheckUrl, TYPICAL_PRIVATE_GP } from './pricing.js'
import { hasRatingsKey, fetchRatings, score, RATED_LIMIT } from './ratings.js'
import { hasGoogleKey, findPlacesGoogle, mergeOsm, GoogleError } from './google.js'
import './App.css'

const SECTOR_LABEL = { nhs: 'NHS', 'likely-nhs': 'NHS (likely)', private: 'Private', unknown: 'Not stated' }
const SECTOR_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'nhs', label: 'NHS' },
  { id: 'private', label: 'Private' },
]
const STORE = 'doctor-search:last'

// Matches a typed name against the practice name and its doctors, ignoring case, "Dr" and punctuation.
const norm = (s) => s.toLowerCase().replace(/\bdr\.?\s+/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim()
function matchesName(p, who) {
  const q = norm(who)
  if (!q) return true
  const hay = norm([p.name, ...p.doctors].join(' | '))
  return q.split(' ').every((w) => hay.includes(w))
}

function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) || {} } catch { return {} }
}

export default function App() {
  const [saved] = useState(load)
  const [query, setQuery] = useState(saved.query ?? '')
  const [who, setWho] = useState(saved.who ?? '')
  const [searchedWho, setSearchedWho] = useState('')
  const [specId, setSpecId] = useState(saved.specId ?? 'gp')
  const [radius, setRadius] = useState(saved.radius ?? 2)
  const [sector, setSector] = useState('all')
  const [nameFilter, setNameFilter] = useState('')
  const [sort, setSort] = useState(saved.sort ?? 'distance')
  const [ratings, setRatings] = useState({})
  const [ratingsStatus, setRatingsStatus] = useState('idle')
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const [origin, setOrigin] = useState(null)
  const [places, setPlaces] = useState([])
  const [demo, setDemo] = useState(false)
  const [source, setSource] = useState('osm') // where the listings came from: 'google' or 'osm'
  const [enriching, setEnriching] = useState(false)
  const searchNo = useRef(0)
  const [selectedId, setSelectedId] = useState(null)
  const [detail, setDetail] = useState(null)
  const listRef = useRef(null)
  const spec = SPECIALTIES.find((s) => s.id === specId)

  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify({ query, specId, radius, who, sort })) } catch { /* storage unavailable */ }
  }, [query, specId, radius, who, sort])

  // Live ratings are fetched only when someone sorts by them (each lookup costs API credit).
  useEffect(() => {
    // Google listings already carry their rating, so only OpenStreetMap listings are looked up.
    const todo = places.filter((p) => p.distanceMi <= radius && p.source !== 'google')
    if (sort !== 'rating' || demo || !hasRatingsKey || !todo.length) return
    let live = true
    setRatingsStatus('loading')
    fetchRatings(todo)
      .then((r) => { if (live) { setRatings((prev) => ({ ...prev, ...r })); setRatingsStatus('done') } })
      .catch(() => live && setRatingsStatus('error'))
    return () => { live = false }
  }, [sort, places, demo, radius])

  const ratingOf = (p) => p.rating ?? ratings[p.id] ?? null

  async function run(getOrigin, fallbackQuery) {
    setStatus('loading'); setError(''); setSelectedId(null); setEnriching(false)
    const no = ++searchNo.current
    let o = null, list, usedDemo = false, from = 'osm'
    try {
      try {
        o = await getOrigin()
        if (hasGoogleKey) {
          try {
            list = await findPlacesGoogle(spec, o, radius, who)
            from = 'google'
          } catch (e) {
            if (!(e instanceof GoogleError)) throw e
            console.warn(e.message, '- using OpenStreetMap instead')
          }
        }
        if (from === 'osm') list = await findPlaces(spec, o, radius, who)
      } catch (e) {
        if (!(e instanceof NetworkError)) throw e
        usedDemo = true
        o = o || demoOrigin(fallbackQuery)
        list = demoPlaces(spec, o, radius)
      }
      // Google's own text search already matched the name; OpenStreetMap results are filtered here.
      if (from === 'osm') list = list.filter((p) => matchesName(p, who))
      if (no !== searchNo.current) return
      setOrigin(o); setPlaces(list); setRatings({}); setSearchedWho(who.trim()); setDemo(usedDemo); setSource(from); setStatus('done')
      if (from === 'google' && list.length) {
        // OpenStreetMap is slower, so its NHS codes, operators and named doctors are added when they arrive.
        setEnriching(true)
        const origin = o
        findPlaces(spec, origin, radius)
          .then((osm) => { if (no === searchNo.current) setPlaces((prev) => mergeOsm(prev, osm)) })
          .catch(() => {})
          .finally(() => { if (no === searchNo.current) setEnriching(false) })
      }
    } catch (e) {
      setError(e.message); setStatus('error')
    }
  }

  const searchPostcode = (e) => { e.preventDefault(); run(() => geocode(query), query) }
  const searchHere = () => run(async () => reverseGeocode(await currentPosition()), '')

  const shown = useMemo(() => {
    const q = nameFilter.trim().toLowerCase()
    return places
      .filter((p) => p.distanceMi <= radius)
      .filter((p) => sector === 'all' || (sector === 'nhs' ? p.sector.includes('nhs') : p.sector === sector))
      .filter((p) => !q || `${p.name} ${p.address} ${p.speciality} ${p.doctors.join(' ')}`.toLowerCase().includes(q))
      .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name)
        : sort === 'rating' ? (score(ratingOf(b)) - score(ratingOf(a))) || a.distanceMi - b.distanceMi
        : a.distanceMi - b.distanceMi)
  }, [places, radius, sector, nameFilter, sort, ratings])

  const counts = useMemo(() => ({
    all: places.length,
    nhs: places.filter((p) => p.sector.includes('nhs')).length,
    private: places.filter((p) => p.sector === 'private').length,
  }), [places])

  function select(id) {
    setSelectedId(id)
    listRef.current?.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <div className="app">
      <header className="top band">
        <div className="intro">
          <h1>Find a doctor near you</h1>
          <p>Search NHS and private GPs, dentists, pharmacies and specialists by what they do and how far away they are.</p>
        </div>

        <form className="search" onSubmit={searchPostcode}>
          <label className="field what">
            <span>Looking for</span>
            <select id="specialty" value={specId} onChange={(e) => setSpecId(e.target.value)}>
              {SPECIALTIES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <label className="field who">
            <span>Doctor or practice name <em>(optional)</em></span>
            <input id="who" type="search" value={who} onChange={(e) => setWho(e.target.value)} placeholder="e.g. Dr Patel or Riverside" autoComplete="off" />
          </label>
          <label className="field where">
            <span>Postcode or town</span>
            <input id="postcode" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. M1 1AE or Leeds" autoComplete="postal-code" />
          </label>
          <label className="field within">
            <span>Within</span>
            <select id="radius" value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
              {RADII_MI.map((r) => <option key={r} value={r}>{r} mile{r > 1 ? 's' : ''}</option>)}
            </select>
          </label>
          <div className="actions">
            <button type="submit" className="primary" disabled={status === 'loading'}>
              {status === 'loading' ? 'Searching…' : 'Search'}
            </button>
            <button type="button" className="ghost" onClick={searchHere} disabled={status === 'loading'}>Use my location</button>
          </div>
        </form>
      </header>

      {error && <p className="alert" role="alert">{error}</p>}

      {demo && status === 'done' && (
        <p className="notice">
          Showing <strong>sample data</strong>: the live postcode and map services couldn&rsquo;t be reached from here.
          Run the app on your own computer to see real practices.
        </p>
      )}

      {(status === 'idle' || (status === 'error' && !origin)) && (
        <section className="empty band">
          <RadarMap origin={{ lat: 0, lon: 0 }} places={[]} radiusMi={radius} onSelect={() => {}} />
          <div>
            <h2>Pick a type of care and a postcode</h2>
            <p>Results appear as a list and on the distance ring, with you in the centre. NHS and private providers are colour-coded, and you can narrow them down afterwards.</p>
          </div>
        </section>
      )}

      {status !== 'idle' && origin && (
        <main className="results band">
          <div className="list-col">
            <div className="summary">
              <h2>
                {shown.length} {shown.length === 1 ? 'result' : 'results'}
                <small>{spec.label}{searchedWho && <> matching &ldquo;{searchedWho}&rdquo;</>} within {radius} mi of {origin.label}</small>
              </h2>
              <div className="filters">
                <div className="seg" role="group" aria-label="Provider type">
                  {SECTOR_FILTERS.map((f) => (
                    <button key={f.id} type="button" aria-pressed={sector === f.id} onClick={() => setSector(f.id)}>
                      {f.label} <span>{counts[f.id]}</span>
                    </button>
                  ))}
                </div>
                <input className="namefilter" type="search" placeholder="Filter these results" value={nameFilter} onChange={(e) => setNameFilter(e.target.value)} aria-label="Filter results" />
                <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
                  <option value="distance">Nearest first</option>
                  <option value="rating">Top rated</option>
                  <option value="name">A to Z</option>
                </select>
              </div>
            </div>

            {sort === 'rating' && shown.length > 0 && (
              <p className="sortnote">
                {demo ? 'Ratings here are invented sample ratings. '
                  : !hasRatingsKey ? 'Ratings need a Google Places API key (see the README), so for now everything is unrated and listed nearest first. '
                  : source === 'google' ? 'Google ratings. '
                  : ratingsStatus === 'loading' ? 'Loading Google ratings\u2026 '
                  : ratingsStatus === 'error' ? 'Google ratings couldn\u2019t be loaded, so unrated places are listed nearest first. '
                  : `Google ratings for the ${RATED_LIMIT} nearest places. `}
                Ranked by stars, weighted by how many reviews there are; unrated places come last.
              </p>
            )}

            {enriching && shown.length > 0 && <p className="sortnote">Adding NHS details from OpenStreetMap&hellip;</p>}

            {shown.length === 0 ? (
              <div className="none">
                <p>No {spec.label.toLowerCase()} found{searchedWho && <> matching &ldquo;{searchedWho}&rdquo;</>} with these filters.</p>
                <p>{searchedWho && <>Try part of the name, or choose &ldquo;Any type of care&rdquo;. Individual doctors are often listed only under their practice&rsquo;s name. </>}Try a wider radius, the &ldquo;All&rdquo; filter, or a nearby town. Smaller specialties are often listed under hospitals or clinics.</p>
              </div>
            ) : (
              <ol className="cards" ref={listRef}>
                {shown.map((p, i) => (
                  <li key={p.id} data-id={p.id} className={`card ${p.id === selectedId ? 'on' : ''}`} onClick={() => setSelectedId(p.id)}>
                    <span className={`num ${p.sector}`}>{i + 1}</span>
                    <div className="body">
                      <div className="head">
                        <h3><button type="button" className="namelink" onClick={() => setDetail({ place: p })}>{p.name}</button></h3>
                        <span className="dist">{p.distanceMi.toFixed(1)} mi</span>
                      </div>
                      <p className="meta">
                        {ratingOf(p) ? (
                          <span className="rating" title={ratingOf(p).source === 'sample' ? 'Invented sample rating' : 'Google rating'}>
                            <b>&#9733; {ratingOf(p).stars.toFixed(1)}</b> ({ratingOf(p).count} {ratingOf(p).source === 'sample' ? 'sample' : 'Google'} review{ratingOf(p).count === 1 ? '' : 's'})
                          </span>
                        ) : sort === 'rating' && <span className="rating none-yet">No rating</span>}
                        <span className={`badge ${p.sector}`}>{SECTOR_LABEL[p.sector]}</span>
                        {p.speciality && <span className="spec">{p.speciality}</span>}
                        {p.wheelchair === 'yes' && <span className="spec">Step-free access</span>}
                      </p>
                      {(() => {
                        const pr = priceFor(p, specId, demo)
                        if (!pr) return null
                        return (
                          <p className={`price ${pr.kind}`}>
                            <b>{pr.amount}</b>{' '}
                            <span>{pr.kind === 'listed' ? 'listed price' : pr.kind === 'sample' ? 'sample price, invented for the preview' : <>estimate: {TYPICAL_PRIVATE_GP.what}, not this clinic&rsquo;s price</>}</span>{' '}
                            <a href={priceCheckUrl(p)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>Check price</a>
                          </p>
                        )
                      })()}
                      {p.doctors.length > 0 && (
                        <p className="docs">
                          {p.doctors.map((d) => <button key={d} type="button" className="namelink" onClick={() => setDetail({ place: p, doctor: d })}>{d}</button>)}
                        </p>
                      )}
                      {p.address && <p className="addr">{p.address}</p>}
                      {p.hours && <p className="hours">Hours: {p.hours}</p>}
                      <p className="links">
                        <Phone place={p} demo={demo} />
                        {p.website && <a href={p.website.startsWith('http') ? p.website : `https://${p.website}`} target="_blank" rel="noreferrer">Website</a>}
                        <a href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`} target="_blank" rel="noreferrer">Directions</a>
                        {p.googleUrl && <a href={p.googleUrl} target="_blank" rel="noreferrer">Google Maps</a>}
                        {p.osmUrl && <a href={p.osmUrl} target="_blank" rel="noreferrer">Map details</a>}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <aside className="map-col">
            <RadarMap origin={origin} places={shown} radiusMi={radius} selectedId={selectedId} onSelect={select} />
            <ul className="legend">
              <li><i className="nhs" /> NHS</li>
              <li><i className="private" /> Private</li>
              <li><i className="unknown" /> Not stated</li>
              <li><i className="you" /> You</li>
            </ul>
          </aside>
        </main>
      )}

      <Details open={detail} onClose={() => setDetail(null)} spec={spec} demo={demo} price={detail ? priceFor(detail.place, specId, demo) : null} all={places.filter((p) => p.distanceMi <= radius)} radiusMi={radius} onOpen={(d) => { setDetail(d); setSelectedId(d.place.id) }} rating={detail ? ratingOf(detail.place) : null} />

      <footer className="foot band">
        <p>
          Live data comes from {source === 'google' && <>Google Maps, </>}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> and <a href="https://postcodes.io" target="_blank" rel="noreferrer">postcodes.io</a> (Office for National Statistics data). NHS or private status is inferred from each listing and may be incomplete, so check with the practice before you go.
          To register with a GP, see <a href="https://www.nhs.uk/service-search/find-a-gp" target="_blank" rel="noreferrer">nhs.uk</a>. In an emergency call 999, or 111 for urgent advice.
        </p>
      </footer>
    </div>
  )
}
