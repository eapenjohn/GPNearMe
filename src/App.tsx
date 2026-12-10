import { useMemo, useRef, useState } from 'react'
import type { DetailTarget, Place, SectorFilter } from './types'
import { SPECIALTIES } from './config/specialties'
import { currentPosition, geocode, reverseGeocode } from './services/geo'
import { hasGoogleKey } from './services/google'
import { priceFor } from './services/pricing'
import { useSavedSearch } from './hooks/useSavedSearch'
import { usePlaceSearch } from './hooks/usePlaceSearch'
import { useRatings } from './hooks/useRatings'
import { useTheme } from './hooks/useTheme'
import ThemePicker from './components/ThemePicker'
import { sectorCounts, visiblePlaces } from './utils/results'
import SearchForm from './components/SearchForm'
import ResultsHeader from './components/ResultsHeader'
import SortNote from './components/SortNote'
import ResultCard from './components/ResultCard'
import NoResults from './components/NoResults'
import MapPanel from './components/MapPanel'
import EmptyState from './components/EmptyState'
import Attribution from './components/Attribution'
import Footer from './components/Footer'
import SafetyNote from './components/SafetyNote'
import LegalPage from './components/LegalPage'
import { useHashPage } from './hooks/useHashPage'
import DetailsDialog from './components/details/DetailsDialog'
import './App.css'

export default function App() {
  const form = useSavedSearch()
  const { query, who, specId, radius, sort, setSort } = form
  const spec = SPECIALTIES.find((s) => s.id === specId) ?? SPECIALTIES[0]
  const { status, error, origin, places, demo, source, enriching, searchedWho, search } = usePlaceSearch()
  const { ratingOf, status: ratingsStatus } = useRatings(places, { sort, demo, radius })

  const { theme, setTheme } = useTheme()
  const page = useHashPage()
  const [sector, setSector] = useState<SectorFilter>('all')
  const [text, setText] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<DetailTarget | null>(null)
  const listRef = useRef<HTMLOListElement>(null)

  const run = (getOrigin: Parameters<typeof search>[0], fallbackQuery: string) => {
    setSelectedId(null)
    return search(getOrigin, { spec, radius, who, fallbackQuery })
  }

  const shown = visiblePlaces(places, { radius, sector, text, sort, ratingOf })
  const counts = useMemo(() => sectorCounts(places), [places])
  const nearby = places.filter((p) => p.distanceMi <= radius)

  function selectFromMap(id: string) {
    setSelectedId(id)
    listRef.current?.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }
  const openDetail = (place: Place, doctor?: string) => setDetail({ place, doctor })

  if (page) {
    return (
      <div className="app">
        <LegalPage page={page} />
        <Footer source={source} />
      </div>
    )
  }

  return (
    <div className="app">
      <header className="top band">
        <div className="intro-row">
          <div className="intro">
            <h1>Find a doctor near you</h1>
            <p>Search NHS and private GPs, dentists, pharmacies and specialists by what they do and how far away they are.</p>
          </div>
          <ThemePicker theme={theme} onChange={setTheme} />
        </div>
        <SearchForm
          specId={specId} onSpecId={form.setSpecId}
          who={who} onWho={form.setWho}
          query={query} onQuery={form.setQuery}
          radius={radius} onRadius={form.setRadius}
          loading={status === 'loading'}
          onSearch={() => run(() => geocode(query), query)}
          onSearchHere={() => run(async () => reverseGeocode(await currentPosition()), '')}
        />
      </header>

      {error && <p className="alert" role="alert">{error}</p>}

      {demo && status === 'done' && (
        <p className="notice">
          Showing <strong>sample data</strong>: the live postcode and map services couldn&rsquo;t be reached from here.
          Run the app on your own computer to see real practices.
        </p>
      )}

      {(status === 'idle' || (status === 'error' && !origin)) && <EmptyState radius={radius} />}

      {status !== 'idle' && origin && (
        <main className="results band">
          <div className="list-col">
            <ResultsHeader
              count={shown.length} specLabel={spec.label} searchedWho={searchedWho} radius={radius} originLabel={origin.label}
              counts={counts} sector={sector} onSector={setSector} text={text} onText={setText} sort={sort} onSort={setSort}
            />
            <SafetyNote />
            {sort === 'rating' && shown.length > 0 && <SortNote demo={demo} hasKey={hasGoogleKey()} source={source} status={ratingsStatus} />}
            {enriching && shown.length > 0 && <p className="sortnote">Adding NHS details from OpenStreetMap&hellip;</p>}
            {shown.length === 0 ? (
              <NoResults specLabel={spec.label} searchedWho={searchedWho} />
            ) : (
              <ol className="cards" ref={listRef}>
                {shown.map((p, i) => (
                  <ResultCard key={p.id} place={p} index={i} selected={p.id === selectedId} rating={ratingOf(p)}
                    sort={sort} specId={specId} demo={demo} onSelect={setSelectedId} onOpen={openDetail} />
                ))}
              </ol>
            )}
            <Attribution places={shown} demo={demo} />
          </div>
          <MapPanel origin={origin} places={shown} radiusMi={radius} selectedId={selectedId} onSelect={selectFromMap} />
        </main>
      )}

      <DetailsDialog
        open={detail} onClose={() => setDetail(null)} spec={spec} demo={demo}
        price={detail ? priceFor(detail.place, specId, demo) : null}
        rating={detail ? ratingOf(detail.place) : null}
        all={nearby} radiusMi={radius}
        onOpen={(d) => { setDetail(d); setSelectedId(d.place.id) }}
      />

      <Footer source={source} />
    </div>
  )
}
