export default function Stars({ n }: { n: number }) {
  return (
    <span className="stars" aria-label={`${n} out of 5 stars`}>
      {'★'.repeat(n)}<i>{'★'.repeat(5 - n)}</i>
    </span>
  )
}
