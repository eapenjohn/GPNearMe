// A distance "radar": you at the centre, rings at fractions of the search
// radius, each result plotted by true bearing and distance. Needs no map tiles,
// so it works offline and inside sandboxed previews.
const SIZE = 400, C = SIZE / 2, R = 176

export default function RadarMap({ origin, places, radiusMi, selectedId, onSelect }) {
  if (!origin) return null
  const kLon = Math.cos((origin.lat * Math.PI) / 180)
  const pos = (p) => {
    const dx = (p.lon - origin.lon) * 69 * kLon
    const dy = (p.lat - origin.lat) * 69
    const s = R / radiusMi
    return [C + dx * s, C - dy * s]
  }
  const rings = [1 / 3, 2 / 3, 1]
  const fmt = (v) => (v < 1 ? v.toFixed(1) : Math.round(v * 10) / 10) + ' mi'
  const selected = places.find((p) => p.id === selectedId)

  return (
    <svg className="radar" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Map of ${places.length} results within ${radiusMi} miles`}>
      <circle cx={C} cy={C} r={R} className="radar-bg" />
      {rings.map((f) => (
        <g key={f}>
          <circle cx={C} cy={C} r={R * f} className="ring" />
          <text x={C + 4} y={C - R * f + 13} className="ring-label">{fmt(radiusMi * f)}</text>
        </g>
      ))}
      <line x1={C - R} y1={C} x2={C + R} y2={C} className="axis" />
      <line x1={C} y1={C - R} x2={C} y2={C + R} className="axis" />
      <text x={C} y={C - R - 8} className="compass">N</text>
      {selected && (() => {
        const [x, y] = pos(selected)
        return <line x1={C} y1={C} x2={x} y2={y} className="leader" />
      })()}
      {places.map((p, i) => {
        const [x, y] = pos(p)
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
