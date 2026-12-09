import type { ListingSource, RatingsStatus } from '../types'
import { RATED_LIMIT } from '../services/ratings'

export interface SortNoteProps {
  demo: boolean
  hasKey: boolean
  source: ListingSource
  status: RatingsStatus
}

/** Explains where "Top rated" ratings come from. */
export default function SortNote({ demo, hasKey, source, status }: SortNoteProps) {
  const lead = demo ? 'Ratings here are invented sample ratings. '
    : !hasKey ? 'Ratings need a Google Places API key (see the README), so for now everything is unrated and listed nearest first. '
    : source === 'google' ? 'Google ratings. '
    : status === 'loading' ? 'Loading Google ratings… '
    : status === 'error' ? 'Google ratings couldn’t be loaded, so unrated places are listed nearest first. '
    : `Google ratings for the ${RATED_LIMIT} nearest places. `
  return (
    <p className="sortnote">
      {lead}
      Ranked by stars, weighted by how many reviews there are; unrated places come last.
    </p>
  )
}
