# Find a doctor near you

A React + TypeScript (Vite) app that searches for NHS and private GPs, dentists, pharmacies,
opticians and medical specialists near a UK postcode, town or your current location.

## Run it on your laptop

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
cd doctor-search
npm install
npm run dev        # opens on http://localhost:5173
```

To make a production build: `npm run build` (type-checks, then outputs to `dist/`), then `npm run preview` to try it.

## Checks

```bash
npm run typecheck   # TypeScript, strict mode
npm test            # unit tests (Vitest + React Testing Library), all data services mocked
npm run coverage    # tests with a coverage report; fails below 80%
npm run lint        # oxlint
```

## Google listings and ratings (optional key)

With a Google key, practices come from Google Places (Text Search): better coverage, plus phone,
website, opening hours and star ratings in one lookup. OpenStreetMap is still queried in the
background and its NHS codes, operators, named doctors and NHS/private tags are merged into the
matching Google listings. Without a key, or if Google fails, the app uses OpenStreetMap alone.
Each search costs up to 3 Google requests per query (20 results each); check Google's pricing.

### Sorting by reviews

"Top rated" ranks results by star rating, weighted by how many reviews there are, with
unrated places last. Ratings come from the Google Places API (New), because OpenStreetMap has none:

1. In Google Cloud, enable **Places API (New)** and create an API key.
2. Copy `.env.example` to `.env` and set `VITE_GOOGLE_PLACES_KEY=your-key`.
3. Restart `npm run dev`.

Only the 20 nearest results are looked up, and only when you choose "Top rated", to keep costs low
(Google bills per lookup; check its current pricing). The key is visible in the browser, so restrict
it to your site's address in Google Cloud. Without a key the app still works: every place is shown as
unrated. Ratings are per practice, so doctors at the same practice share a rating.
The preview's ratings are invented sample ratings.

### Data terms

- **Attribution.** Wherever Google Places data is shown (the results list and the details panel),
  the app shows "Google Maps" as Google's policy requires when there is no Google map. Where
  OpenStreetMap data is shown or merged in, it credits "© OpenStreetMap contributors, ODbL".
  See `src/components/Attribution.tsx`.
- **No long-term storage of Google data.** Places content (names, addresses, phone numbers, hours,
  ratings) stays in memory for the current page only. `localStorage` holds only the search form and
  the theme. If favourites, alerts or a backend are added, store only Google place IDs and fetch the
  details again when needed.
- **No copied reviews.** The app shows no review text from Google, nhs.uk or any other site, only
  links to them. The preview's sample reviews are invented, labelled as such, and name no real site.
- Check the [Places API policies](https://developers.google.com/maps/documentation/places/web-service/policies)
  and the [OpenStreetMap copyright page](https://www.openstreetmap.org/copyright) again before launch.

## Private GP prices

Private results show a consultation price, always labelled with where it comes from:

- **Listed price:** the clinic's OpenStreetMap listing states it (`charge` or `fee` tag).
- **Estimate:** otherwise private GPs show the typical UK range (£40 to £95 for a short
  appointment, from Which?, January 2026). It is clearly marked as not that clinic's price.
  Update it in `src/services/pricing.ts`.
- **Sample price:** in the preview only, invented.

Each price has a "Check price" link to the clinic's website, or a best-match search for its fees page.

## Clinics in the details panel

The details panel has three tabs: Overview, Clinics and Reviews. In the Clinics tab, a doctor shows **Clinics where they practise**: every listing in the current results that
names that doctor. A practice shows **this clinic and its branches**: listings with the same OpenStreetMap
`operator`/`brand`, or the same name apart from "(Branch)". Both only cover the places loaded by the
current search, so they can be incomplete; the panel says so.

## How it works

| What | Source | Key needed? |
| --- | --- | --- |
| Postcode / town to coordinates | [postcodes.io](https://postcodes.io) | No |
| Doctor or practice name | Matched against OpenStreetMap name, operator and doctor tags (sample data has invented doctor names) | No |
| "Use my location" | Browser geolocation + postcodes.io reverse lookup | No |
| Star ratings (optional) | Google Places API (New), only with a key in `.env` | Yes |
| Practices and specialists | Google Places with a key, else [OpenStreetMap](https://www.openstreetmap.org) via the [Overpass API](https://overpass-api.de) | No |

- Each "Looking for" option maps to OpenStreetMap tags and Google searches in `src/config/specialties.ts`
  (for example `amenity=dentist`, or `healthcare:speciality=dermatology`). Add or edit options there.
- NHS vs private is inferred in `classify()` in `src/services/osm.ts` from the operator, name and
  `operator:type` tags. UK GP practices with no other information are shown as "NHS (likely)".
- If the live services can't be reached (offline, a blocked network or a sandboxed preview),
  the app falls back to clearly labelled **sample data** from `src/services/demo.ts`. The sample
  names are invented and the phone numbers are from Ofcom's reserved fictional range.

## Files

```
src/
  App.tsx                    page layout: wires hooks to components
  types.ts                   shared types (Place, Specialty, Rating, ...)
  config/specialties.ts      care types, their OpenStreetMap tags and Google searches
  services/                  data sources, no React
    geo.ts                   postcodes.io, browser location, distances
    google.ts                Google Places listings, OpenStreetMap merge
    osm.ts                   Overpass (OpenStreetMap) listings, NHS/private classification
    ratings.ts               Google ratings for OpenStreetMap listings
    pricing.ts, demo.ts      price labels, offline sample data
    http.ts                  fetch wrapper and NetworkError
  hooks/                     useSavedSearch, usePlaceSearch, useRatings
  components/                SearchForm, ResultsHeader, ResultCard, RadarMap, MapPanel, ...
    details/                 the details dialog, its tabs and text
  utils/                     filtering, sorting, formatting
  test/                      test setup and fixtures
```
Tests sit next to the code they cover (`*.test.ts`, `*.test.tsx`).

## Ideas for later

- Review sites (Google, NHS, CQC, Doctify, iWantGreatCare, Trustpilot) have no free keyless APIs, so the details view links to each site's page: directly for Google Maps, and for nhs.uk when the listing has an NHS ODS code (`ref:GB:nhs`); otherwise via DuckDuckGo's `\` shortcut, which jumps to the top matching page on that site. Google Places API (paid key) could show live star ratings.
- A real map: add `leaflet` + `react-leaflet` with OpenStreetMap tiles alongside the ring.
