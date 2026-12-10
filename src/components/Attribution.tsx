// Data credits the sources' terms ask for.
// Google: Places data shown without a Google map must carry the Google Maps attribution
// (logo, or the exact text "Google Maps": not translated, re-cased or split across lines).
// https://developers.google.com/maps/documentation/places/web-service/policies
// OpenStreetMap: credit "© OpenStreetMap contributors" and the ODbL, linked to the copyright page.
// https://www.openstreetmap.org/copyright
import type { Place } from '../types'
import { OSM_COPYRIGHT, sourcesOf } from '../utils/attribution'

/** Sample data (demo) comes from neither source, so it gets no credit line. */
export default function Attribution({ places, demo = false }: { places: Place[]; demo?: boolean }) {
  const { google, osm } = sourcesOf(places)
  if (demo || (!google && !osm)) return null
  return (
    <p className="attribution">
      {google && <span className="google-attribution" translate="no">Google Maps</span>}
      {osm && (
        <span>
          {google && 'Some details '}<a href={OSM_COPYRIGHT} target="_blank" rel="noreferrer">&copy; OpenStreetMap contributors, ODbL</a>
        </span>
      )}
    </p>
  )
}
