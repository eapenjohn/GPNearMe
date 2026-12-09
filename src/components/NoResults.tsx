export default function NoResults({ specLabel, searchedWho }: { specLabel: string; searchedWho: string }) {
  return (
    <div className="none">
      <p>No {specLabel.toLowerCase()} found{searchedWho && <> matching &ldquo;{searchedWho}&rdquo;</>} with these filters.</p>
      <p>{searchedWho && <>Try part of the name, or choose &ldquo;Any type of care&rdquo;. Individual doctors are often listed only under their practice&rsquo;s name. </>}Try a wider radius, the &ldquo;All&rdquo; filter, or a nearby town. Smaller specialties are often listed under hospitals or clinics.</p>
    </div>
  )
}
