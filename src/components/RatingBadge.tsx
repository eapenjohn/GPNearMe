import type { Rating } from '../types'

export default function RatingBadge({ rating }: { rating: Rating }) {
  const sample = rating.source === 'sample'
  return (
    <span className="rating" title={sample ? 'Invented sample rating' : 'Google rating'}>
      <b>&#9733; {rating.stars.toFixed(1)}</b> ({rating.count} {sample ? 'sample' : 'Google'} review{rating.count === 1 ? '' : 's'})
    </span>
  )
}
