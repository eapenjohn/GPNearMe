import type { SectorFilter, SortKey } from '../types'

const SECTOR_FILTERS: { id: SectorFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'nhs', label: 'NHS' },
  { id: 'private', label: 'Private' },
]

export interface ResultsHeaderProps {
  count: number
  specLabel: string
  searchedWho: string
  radius: number
  originLabel: string
  counts: Record<SectorFilter, number>
  sector: SectorFilter
  onSector: (s: SectorFilter) => void
  text: string
  onText: (t: string) => void
  sort: SortKey
  onSort: (s: SortKey) => void
}

/** Result count, what was searched, and the sector / text / sort controls. */
export default function ResultsHeader(props: ResultsHeaderProps) {
  const { count, specLabel, searchedWho, radius, originLabel, counts, sector, onSector, text, onText, sort, onSort } = props
  return (
    <div className="summary">
      <h2>
        {count} {count === 1 ? 'result' : 'results'}
        <small>{specLabel}{searchedWho && <> matching &ldquo;{searchedWho}&rdquo;</>} within {radius} mi of {originLabel}</small>
      </h2>
      <div className="filters">
        <div className="seg" role="group" aria-label="Provider type">
          {SECTOR_FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={sector === f.id} onClick={() => onSector(f.id)}>
              {f.label} <span>{counts[f.id]}</span>
            </button>
          ))}
        </div>
        <input className="namefilter" type="search" placeholder="Filter these results" value={text} onChange={(e) => onText(e.target.value)} aria-label="Filter results" />
        <select value={sort} onChange={(e) => onSort(e.target.value as SortKey)} aria-label="Sort by">
          <option value="distance">Nearest first</option>
          <option value="rating">Top rated</option>
          <option value="name">A to Z</option>
        </select>
      </div>
    </div>
  )
}
