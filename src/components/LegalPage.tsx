// Privacy policy and terms of use. A starting template written for this app, not legal advice:
// the owner should review it (and fill in the contact details) before the app goes public.
import type { Page } from '../hooks/useHashPage'

export const LAST_UPDATED = '10 December 2026'
export const CONTACT = '[your contact email]'

function Privacy() {
  return (
    <>
      <h1>Privacy policy</h1>
      <p className="muted">Last updated {LAST_UPDATED}</p>
      <p>This app helps you find GPs, dentists, pharmacies and other health services near a place you choose. It has no accounts and no sign-in, and we don&rsquo;t keep a record of your searches.</p>

      <h2>What you enter and where it goes</h2>
      <ul>
        <li><strong>Postcode or town.</strong> Sent to <a href="https://postcodes.io" target="_blank" rel="noreferrer">postcodes.io</a> to find its location.</li>
        <li><strong>Your location</strong>, only if you press &ldquo;Use my location&rdquo; and your browser allows it. It is used for that search only, and sent to postcodes.io to find the nearest postcode.</li>
        <li><strong>The search area, type of care and any name you type.</strong> Sent to Google Places (Google Maps Platform) and to OpenStreetMap&rsquo;s Overpass servers to find nearby services.</li>
      </ul>
      <p>These services receive your device&rsquo;s IP address, as with any web request, and handle it under their own privacy policies: <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google</a>, <a href="https://postcodes.io/about" target="_blank" rel="noreferrer">postcodes.io</a> and <a href="https://osmfoundation.org/wiki/Privacy_Policy" target="_blank" rel="noreferrer">OpenStreetMap</a>.</p>

      <h2>Cookies and storage on your device</h2>
      <p>The app sets no cookies and uses no analytics or advertising trackers. It keeps two things in your browser&rsquo;s local storage, so they are there next time: your last search (type of care, name, postcode and radius) and your chosen theme. They never leave your device. Clear your browser&rsquo;s site data to remove them.</p>
      <p>The app&rsquo;s font is served by the app itself, so no font request goes to a third party.</p>

      <h2>Your rights</h2>
      <p>We don&rsquo;t hold personal data about you on a server. For questions about this policy, contact {CONTACT}. You can also contact the <a href="https://ico.org.uk" target="_blank" rel="noreferrer">Information Commissioner&rsquo;s Office</a>.</p>
    </>
  )
}

function Terms() {
  return (
    <>
      <h1>Terms of use</h1>
      <p className="muted">Last updated {LAST_UPDATED}</p>

      <h2>Not medical advice</h2>
      <p>This app is a directory, not a medical service, and is not part of the NHS. It does not give medical advice. In an emergency call 999. For urgent advice call 111 or use <a href="https://111.nhs.uk" target="_blank" rel="noreferrer">111 online</a>.</p>

      <h2>Where the information comes from</h2>
      <p>Listings, opening hours, phone numbers and ratings come from third parties: Google Maps, OpenStreetMap contributors and postcodes.io. They may be out of date, incomplete or wrong. Check details with the practice before you go.</p>
      <ul>
        <li><strong>NHS or private.</strong> Inferred from each listing. &ldquo;NHS (likely)&rdquo; means a GP surgery that doesn&rsquo;t say either way; most UK GP surgeries are NHS. Confirm with the practice.</li>
        <li><strong>Prices.</strong> A price shown as an estimate is a typical range, not that clinic&rsquo;s price.</li>
        <li><strong>Ratings and reviews.</strong> Ratings are Google&rsquo;s. Review links open other sites, which are responsible for their own content.</li>
      </ul>

      <h2>Using the app</h2>
      <p>The app is provided as it is, free of charge. We are not responsible for decisions made using it, or for the services it lists. To the extent the law allows, we accept no liability for loss arising from its use. Nothing in these terms limits rights you have by law.</p>
      <p>Questions: {CONTACT}.</p>
    </>
  )
}

export default function LegalPage({ page }: { page: Page }) {
  return (
    <main className="legal band">
      <p><a href="#">&larr; Back to search</a></p>
      <article>{page === 'privacy' ? <Privacy /> : <Terms />}</article>
    </main>
  )
}
