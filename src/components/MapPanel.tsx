import type { Origin, Place } from '../types'
import RadarMap from './RadarMap'

export interface MapPanelProps {
  origin: Origin
  places: Place[]
  radiusMi: number
  selectedId: string | null
  onSelect: (id: string) => void
}

/** The distance ring with its colour legend. */
export default function MapPanel(props: MapPanelProps) {
  return (
    <aside className="map-col">
      <RadarMap {...props} />
      <ul className="legend">
        <li><i className="nhs" /> NHS</li>
        <li><i className="private" /> Private</li>
        <li><i className="unknown" /> Not stated</li>
        <li><i className="you" /> You</li>
      </ul>
    </aside>
  )
}
