import RadarMap from './RadarMap'

/** Shown before the first search. */
export default function EmptyState({ radius }: { radius: number }) {
  return (
    <section className="empty band">
      <RadarMap origin={{ lat: 0, lon: 0 }} places={[]} radiusMi={radius} onSelect={() => {}} />
      <div>
        <h2>Pick a type of care and a postcode</h2>
        <p>Results appear as a list and on the distance ring, with you in the centre. NHS and private providers are colour-coded, and you can narrow them down afterwards.</p>
      </div>
    </section>
  )
}
