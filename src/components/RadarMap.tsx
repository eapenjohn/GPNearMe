// A distance "radar": you at the centre, rings at fractions of the search
// radius, each result plotted by true bearing and distance. Needs no map tiles,
// so it works offline and inside sandboxed previews.
import type { LatLon, Place } from '../types'
import { plot, RADAR, ringLabel } from '../utils/format'

const { SIZE, C, R } = RADAR
const RINGS = [1 / 3, 2 / 3, 1]

export interface RadarMapProps {
  origin: LatLon | null
  places: Place[]
  radiusMi: number
  selectedId?: string | null
  onSelect: (id: string) => void
}

export default function RadarMap({ origin, places, radiusMi, selectedId, onSelect }: RadarMapProps) {
  if (!origin) return null
  const selected = places.find((p) => p.id === selectedId)

  return (
    <svg className="radar" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Map of ${places.length} results within ${radiusMi} miles`}>
      <circle cx={C} cy={C} r={R} className="radar-bg" />
      {RINGS.map((f) => (
        <g key={f}>
          <circle cx={C} cy={C} r={R * f} className="ring" />
          <text x={C + 4} y={C - R * f + 13} className="ring-label">{ringLabel(radiusMi * f)}</text>
        </g>
      ))}
      <line x1={C - R} y1={C} x2={C + R} y2={C} className="axis" />
      <line x1={C} y1={C - R} x2={C} y2={C + R} className="axis" />
      <text x={C} y={C - R - 8} className="compass">N</text>
      {selected && (() => {
        const [x, y] = plot(origin, selected, radiusMi)
        return <line x1={C} y1={C} x2={x} y2={y} className="leader" />
      })()}
      {places.map((p, i) => {
        const [x, y] = plot(origin, p, radiusMi)
        const on = p.id === selectedId
        return (
          <g key={p.id} className={`pin ${p.sector} ${on ? 'on' : ''}`} transform={`translate(${x} ${y})`}
            onClick={() => onSelect(p.id)} tabIndex={0} role="button" aria-label={`${i + 1}. ${p.name}`}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(p.id)}>
            <circle r={on ? 13 : 10} />
            <text y={4}>{i + 1}</text>
          </g>
        )
      })}
      <g className="you" transform={`translate(${C} ${C})`}>
        <circle r={12} className="you-halo" />
        <circle r={6} />
      </g>
    </svg>
  )
}
