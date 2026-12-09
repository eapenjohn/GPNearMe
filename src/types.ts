// Shared types for the doctor search app.

export type Sector = 'nhs' | 'likely-nhs' | 'private' | 'unknown'
export type SectorFilter = 'all' | 'nhs' | 'private'
export type SortKey = 'distance' | 'rating' | 'name'
export type ListingSource = 'google' | 'osm'
export type SearchStatus = 'idle' | 'loading' | 'done' | 'error'
export type RatingsStatus = 'idle' | 'loading' | 'done' | 'error'

export interface LatLon {
  lat: number
  lon: number
}

/** A search centre: a coordinate plus a human label such as "RG5 4NH, Wokingham". */
export interface Origin extends LatLon {
  label: string
}

/** A Google Places text search: the text, and optionally a Places type results must have. */
export interface GoogleQuery {
  q: string
  type?: string
}

/** A "Looking for" option: how to find it in OpenStreetMap and in Google Places. */
export interface Specialty {
  id: string
  label: string
  /** Overpass tag filters, e.g. `[amenity=doctors]` */
  osm: string[]
  google: GoogleQuery[]
  /** What one result is called, e.g. "GP practice" */
  noun: string
  /** Results to leave out, e.g. physios that Google files under "doctor" in a GP search */
  exclude?: Exclusion
}

export interface Exclusion {
  /** Google Places types */
  types: string[]
  /** Matched against the place name */
  name: RegExp
}

export interface Rating {
  stars: number
  count: number
  source: 'google' | 'sample'
  url?: string
}

/** One practice, clinic or doctor listing, whatever source it came from. */
export interface Place extends LatLon {
  id: string
  name: string
  distanceMi: number
  address: string
  phone: string
  website: string
  hours: string
  speciality: string
  wheelchair: string
  description: string
  operator: string
  /** A price only when the listing states one */
  price: string
  /** NHS ODS code, e.g. M83100 */
  ods: string
  doctors: string[]
  /** Google ratings of individual doctors at this clinic, by doctor name */
  doctorRatings?: Record<string, Rating>
  sector: Sector
  rating?: Rating | null
  googleUrl?: string
  osmUrl: string
  source?: ListingSource
  demo?: boolean
}

/** Tags from an OpenStreetMap element. */
export type OsmTags = Record<string, string | undefined>

export interface PriceInfo {
  amount: string
  kind: 'listed' | 'sample' | 'typical'
}

/** What the details dialog shows: a practice, or a doctor at a practice. */
export interface DetailTarget {
  place: Place
  doctor?: string
}
