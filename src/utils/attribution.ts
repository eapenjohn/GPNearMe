// Which data sources a set of listings drew on, for the credits in components/Attribution.tsx.
import type { Place } from '../types'

export const OSM_COPYRIGHT = 'https://www.openstreetmap.org/copyright'

/** Which sources a set of listings drew on: Google listings, and OSM listings or OSM details merged into Google ones. */
export function sourcesOf(places: Place[]): { google: boolean; osm: boolean } {
  return {
    google: places.some((p) => p.source === 'google'),
    osm: places.some((p) => p.source !== 'google' || Boolean(p.osmUrl)),
  }
}
