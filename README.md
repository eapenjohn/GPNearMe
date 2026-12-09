# Find a doctor near you

A React (Vite) app that searches for NHS and private GPs, dentists, pharmacies,
opticians and medical specialists near a UK postcode, town or your current location.

## Run it on your laptop

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
cd doctor-search
npm install
npm run dev        # opens on http://localhost:5173
```

To make a production build: `npm run build` (output in `dist/`), then `npm run preview` to try it.

## Sorting by reviews (optional Google key)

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

## Private GP prices

Private results show a consultation price, always labelled with where it comes from:

- **Listed price:** the clinic's OpenStreetMap listing states it (`charge` or `fee` tag).
- **Estimate:** otherwise private GPs show the typical UK range (£40 to £95 for a short
  appointment, from Which?, January 2026). It is clearly marked as not that clinic's price.
  Update it in `src/pricing.js`.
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
| Practices and specialists | [OpenStreetMap](https://www.openstreetmap.org) via the [Overpass API](https://overpass-api.de) | No |

- Each "Looking for" option maps to OpenStreetMap tags in `src/specialties.js`
  (for example `amenity=dentist`, or `healthcare:speciality=dermatology`). Add or edit options there.
- NHS vs private is inferred in `classify()` in `src/api.js` from the operator, name and
  `operator:type` tags. UK GP practices with no other information are shown as "NHS (likely)".
- If the live services can't be reached (offline, a blocked network or a sandboxed preview),
  the app falls back to clearly labelled **sample data** from `src/demo.js`. The sample
  names are invented and the phone numbers are from Ofcom's reserved fictional range.

## Files

```
src/App.jsx          page, search form, filters, results list
src/RadarMap.jsx     the distance ring (SVG, no map tiles needed)
src/api.js           postcodes.io + Overpass calls, NHS/private classification
src/specialties.js   the list of care types and their OpenStreetMap tags
src/demo.js          offline sample data
```

## Ideas for later

- Official NHS listings: the NHS Service Search API (developer.api.nhs.uk) gives GP and
  dentist data, including whether they accept new patients, but needs a free subscription
  key and a small server-side proxy to keep the key private.
- Review sites (Google, NHS, CQC, Doctify, iWantGreatCare, Trustpilot) have no free keyless APIs, so the details view links to each site's page: directly for Google Maps, and for nhs.uk when the listing has an NHS ODS code (`ref:GB:nhs`); otherwise via DuckDuckGo's `\` shortcut, which jumps to the top matching page on that site. Google Places API (paid key) could show live star ratings.
- A real map: add `leaflet` + `react-leaflet` with OpenStreetMap tiles alongside the ring.
