import { useRef, useState } from 'react'
import type { ListingSource, Origin, Place, SearchStatus, Specialty } from '../types'
import { NetworkError } from '../services/http'
import { findPlaces } from '../services/osm'
import { findPlacesGoogle, GoogleError, hasGoogleKey, mergeOsm } from '../services/google'
import { demoOrigin, demoPlaces } from '../services/demo'
import { matchesName } from '../utils/results'
import { groupByClinic } from '../utils/clinics'

export interface SearchParams {
  spec: Specialty
  radius: number
  who: string
  /** Typed location, used to pick a sample area if the live services are unreachable */
  fallbackQuery: string
}

/**
 * Runs a search: Google Places when a key is set, else OpenStreetMap; sample data when offline.
 * After a Google search, OpenStreetMap's NHS details are merged in when they arrive.
 */
export function usePlaceSearch() {
  const [status, setStatus] = useState<SearchStatus>('idle')
  const [error, setError] = useState('')
  const [origin, setOrigin] = useState<Origin | null>(null)
  const [places, setPlaces] = useState<Place[]>([])
  const [demo, setDemo] = useState(false)
  const [source, setSource] = useState<ListingSource>('osm')
  const [enriching, setEnriching] = useState(false)
  const [searchedWho, setSearchedWho] = useState('')
  const searchNo = useRef(0)

  async function search(getOrigin: () => Promise<Origin>, { spec, radius, who, fallbackQuery }: SearchParams) {
    setStatus('loading'); setError(''); setEnriching(false)
    const no = ++searchNo.current
    let o: Origin | null = null
    let list: Place[] = []
    let usedDemo = false
    let from: ListingSource = 'osm'
    try {
      try {
        o = await getOrigin()
        if (hasGoogleKey()) {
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
        from = 'osm'
        o = o || demoOrigin(fallbackQuery)
        list = demoPlaces(spec, o, radius)
      }
      // One card per clinic, with its doctors underneath. A name search then matches a clinic or
      // one of its doctors. Google has already searched by name, so if nothing matches exactly its
      // results are kept.
      list = groupByClinic(list, spec.id)
      const named = list.filter((p) => matchesName(p, who))
      list = from === 'google' && !named.length ? list : named
      if (no !== searchNo.current) return
      setOrigin(o); setPlaces(list); setSearchedWho(who.trim()); setDemo(usedDemo); setSource(from); setStatus('done')
      if (from === 'google' && list.length) {
        // OpenStreetMap is slower, so its NHS codes, operators and named doctors are added when they arrive.
        setEnriching(true)
        findPlaces(spec, o, radius)
          .then((osm) => { if (no === searchNo.current) setPlaces((prev) => mergeOsm(prev, osm)) })
          .catch(() => {})
          .finally(() => { if (no === searchNo.current) setEnriching(false) })
      }
    } catch (e) {
      if (no !== searchNo.current) return
      setError(e instanceof Error ? e.message : String(e)); setStatus('error')
    }
  }

  return { status, error, origin, places, demo, source, enriching, searchedWho, search }
}
