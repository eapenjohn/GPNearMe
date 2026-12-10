# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

GPNearMe: a client-only React 19 + TypeScript (strict) app built with Vite. It searches for NHS and
private GPs, dentists, pharmacies, opticians and specialists near a UK postcode, town or the
browser's location. There is no backend; every data source is called from the browser.

## Commands

Node 20+.

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # tsc --noEmit, then vite build to dist/ (base './', runs from any folder)
npm run typecheck    # tsc --noEmit
npm run lint         # oxlint (.oxlintrc.json: react + oxc plugins)
npm test             # vitest run (jsdom)
npm run coverage     # vitest with v8 coverage; fails below 80% statements/branches/functions/lines
npx vitest run src/services/osm.test.ts        # one file
npx vitest run -t "classify"                   # tests whose name matches
```

## Workflow rules

- Every change goes through a pull request and waits for the owner's approval; never push to `main`.
- Each PR includes a test report: what was run (typecheck, lint, tests, coverage), pass/fail and
  the coverage numbers. The 80% coverage gate is enforced by `vite.config.ts`.
- Live services (postcodes.io, Overpass, Google) are often unreachable from sandboxed or cloud
  environments. That is expected: the app falls back to sample data, and tests mock all network.

## Architecture

Layering: `services/` (data sources, no React) -> `hooks/` (state) -> `App.tsx` (wires hooks to
`components/`). `utils/` holds pure filtering, sorting, grouping and formatting. Shared types are
in `src/types.ts` (`Place` is the central record every source normalizes into).

### Search pipeline (`hooks/usePlaceSearch.ts`)

1. Resolve an origin: `services/geo.ts` (postcodes.io geocode, or browser geolocation + reverse lookup).
2. Listings: if `VITE_GOOGLE_PLACES_KEY` is set, `findPlacesGoogle` (Places API (New) Text Search,
   up to `MAX_PAGES` billed pages per query). A `GoogleError` falls back to OpenStreetMap via
   Overpass (`services/osm.ts`). Without a key, OSM only.
3. Any `NetworkError` (thrown by `services/http.ts` `get()` when fetch itself fails) switches to
   labelled sample data from `services/demo.ts` (`demo` flag drives UI notices). Other errors surface
   as an error message. Keep this distinction when adding a data source: wrap fetches so that
   "unreachable" becomes `NetworkError` (or a source-specific error that the caller falls back from).
4. `utils/clinics.ts` `groupByClinic` folds individual doctors' listings ("Dr X - The Y Practice")
   into their clinic, then the optional name filter (`who`) is applied.
5. After a Google search, OSM is queried in the background and `mergeOsm` adds NHS ODS codes,
   operators, named doctors and NHS/private tags into matching Google listings (`enriching` state).
   A `searchNo` ref discards results from stale searches; preserve that guard in async code.

### Other cross-cutting pieces

- `config/specialties.ts`: each "Looking for" option maps to Overpass tag filters and Google text
  queries/types, plus optional exclusions (e.g. `NOT_GP` keeps physios and skin clinics out of GP
  results). Add or change care types here.
- NHS vs private is inferred, not official: `classify()` in `services/osm.ts`, reused by Google
  normalization and clinic grouping. GP surgeries with no other signal are "NHS (likely)".
- Ratings: Google listings carry their own; `hooks/useRatings.ts` fetches ratings for OSM listings
  only when sort is "Top rated", a key exists and not in demo mode, limited to the nearest
  `RATED_LIMIT` (cost control). `score()` in `services/ratings.ts` weights by review count.
- Prices (`services/pricing.ts`): OSM `charge`/`fee` if present, else a labelled typical-range
  estimate for private GPs. Anything not from the clinic itself must stay labelled as estimate/sample.
- Details dialog (`components/details/`): Overview / Clinics / Reviews tabs. Review sites have no
  keyless APIs, so it builds links (Google Maps, nhs.uk via ODS code, else DuckDuckGo `\` jump).
  "Clinics" only covers places loaded by the current search.
- Persistence: last search (`useSavedSearch`, key `doctor-search:last`) and theme (`useTheme`,
  key `doctor-search:theme`) live in localStorage.
  Never persist Google Places content (Google terms): only place IDs may be stored. Show
  `components/Attribution.tsx` ("Google Maps", OSM ODbL credit) wherever listing data appears,
  and never show review text from other sites (links only; see README "Data terms").

### Env and secrets

- `VITE_GOOGLE_PLACES_KEY` (copy `.env.example` to `.env`) is exposed to the browser by design;
  it must be referrer-restricted. Tests force it to `''` in `vite.config.ts`.
- Any key that must stay private cannot use a `VITE_` prefix and needs a server-side proxy, which
  the app does not have. The app uses no NHS API (dropped in #1).
- Legal pages: `#privacy` and `#terms` (`hooks/useHashPage.ts`, `components/LegalPage.tsx`) are a
  template for the owner to review. Update the privacy policy when adding a data source or storage.
  `SafetyNote` (not medical advice, 999/111) shows above results and in the details panel. The font
  is self-hosted (`@fontsource/public-sans`): add no third-party requests without updating the policy.

## Testing conventions

- Tests sit next to the code (`*.test.ts`, `*.test.tsx`); globals are on (`describe`, `it`, `vi`).
- `src/test/setup.ts` clears localStorage and restores mocks after each test and polyfills
  `<dialog>` `showModal`/`close` and `scrollIntoView` for jsdom. Shared fixtures are in
  `src/test/fixtures.ts`.
- Mock `fetch`/services; never hit real APIs in tests.
