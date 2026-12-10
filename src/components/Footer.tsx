import type { ListingSource } from '../types'

export default function Footer({ source }: { source: ListingSource }) {
  return (
    <footer className="foot band">
      <p>
        Live data comes from {source === 'google' && <>Google Maps, </>}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> and <a href="https://postcodes.io" target="_blank" rel="noreferrer">postcodes.io</a> (Office for National Statistics data). NHS or private status is inferred from each listing and may be incomplete, so check with the practice before you go.
        To register with a GP, see <a href="https://www.nhs.uk/service-search/find-a-gp" target="_blank" rel="noreferrer">nhs.uk</a>. This is not medical advice. In an emergency call 999, or 111 for urgent advice.
      </p>
      <p>
        No cookies or trackers. Your last search and theme are kept in this browser only.
      </p>
      <nav className="foot-links" aria-label="Legal">
        <a href="#privacy">Privacy policy</a>
        <a href="#terms">Terms of use</a>
      </nav>
      <p className="muted">This app is independent and is not part of, or endorsed by, the NHS.</p>
    </footer>
  )
}
