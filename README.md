# Safaga Geo Atlas — Photo & Scroll Repair Edition

An Arabic-first, multi-page, frontend-only Safaga tourism GIS website. The interface retains English technical terminology (Interactive Map, GIS, Analytics, Basemap, Layers, Filters, Reviews).

**Stack:** React 19, TypeScript, Vite, MapLibre GL JS and Recharts. Original project data is included as GeoJSON; no application server is required.

## Open in VS Code

```bash
# From the folder containing the ZIP:
unzip safaga-geoatlas-photo-scroll-fix.zip
cd safaga-geoatlas-photo-scroll-fix

nvm use 24   # if you have Node.js 24 installed with nvm
code .
npm install
npm run dev
```

Open the address shown by Vite (normally `http://127.0.0.1:5173`).

To verify and build:

```bash
npm run typecheck
npm run build
npm run preview
```

## Satellite map

Create a `.env.local` file next to `package.json` and add:

```dotenv
VITE_MAPTILER_KEY=YOUR_MAPTILER_BROWSER_KEY
```

Restart Vite. OpenFreeMap supplies the street/light/dark base styles without a Google Maps API key. Satellite needs an authorized MapTiler browser key. **This key is exposed to the browser** even when loaded from `.env.local`; restrict allowed website origins in your MapTiler settings and leave attribution visible. Directions are links to Google Maps, not in-app routing.

## Updated experience

- **Landing:** fixed sticky five-scene scroll narrative; the image viewport remains visible while scrolling on desktop and mobile. Clicking frame steps scrolls to the matching frame. With reduced motion, steps change scenes without a long scroll region.
- **Page navigation:** route entrance transition with scroll reset and a lightweight visual transition indicator.
- **Micro-interactions:** reveal-on-scroll, card and filter hover states, selection animations, and unobtrusive native-cursor companion on desktop pointer devices only.
- **Interactive map:** animated camera focus, category filtering, marker clustering, optional satellite, density, measuring, optional OSM road/area overlays, and tile-loading status with retry on failure.
- **Refined sidebar:** search, all-category tiles, active selection, additional filters, and one-click map fit/reset.
- **Place pages:** dedicated profiles, geographic neighbors, photo/gallery support, external public-review searches, and links for directions.
- **Articles and Analytics:** light editorial layouts and charts computed from the locally bundled data.

## Routes

The application uses hash routing so it can be deployed on static hosting without rewrite rules.

| Route | Page |
|---|---|
| `#/` | Landing / Home |
| `#/explorer` | Interactive Map |
| `#/analytics` | Analytics |
| `#/directory` | Places directory |
| `#/articles` | Articles |
| `#/articles/marine` | Article detail (example) |
| `#/place/activity-004` | Place profile (example) |
| `#/methodology` | Discover |

## Photos: correct matches only

- The former broad Wikimedia Commons runtime search has been removed: it was assigning repeated and unrelated regional photos to specific place cards.
- The source now has a **curated photo manifest** in `src/lib/media.ts` and a detailed provenance file `IMAGE_CREDITS.md`. Only verified named-venue imagery can appear on a venue card or in its gallery.
- To avoid a blank or broken card, unverified venues use a **distinct, coordinate-based graphic** with the actual place name and coordinates. These graphics are illustrative; they are not venue photographs or road maps.
- The landing and editorial sections use real **regional** Safaga / Soma Bay photos, which are labeled as regional imagery, not as photos of arbitrary venues.
- Valid local photo files can be added to `public/photos/` under the referenced filenames. On load, the UI checks that the files are actually served as images before placing them in a gallery.
- Place profiles with a verified venue photo display a compact responsive photo grid and source credits. Places without a verified photo display a single polished location visual instead of several broken tiles.
- External media comes from Wikimedia Commons; it requires network access, and attribution/usage rights must be confirmed on the linked file pages before commercial publication.

## GIS and third-party features

- The map/place dataset is derived from the two original project workbooks in `source-excel/`. The processed point geometry is in `src/data/locations.geojson`.
- The Google Maps/Tripadvisor/Booking buttons open searches, **not embedded or invented ratings**. Third-party review content is not copied into the frontend.
- The supplementary road/area overlays query public OSM services in the browser. These APIs may throttle or restrict heavy public-site use. For production, prefetch permitted OSM data and serve a versioned GeoJSON/vector tile dataset from your static hosting.
- Coordinates from source files remain unchanged. Different places may share the same coordinate pair, which should not be treated as surveyed entrance accuracy.
- Visitor counts, traffic volumes, and hotel star ratings have not been fabricated.

## Reduced-motion and accessibility

Effects run only when the device/user preferences allow them. Keyboard focus is preserved, the system cursor remains visible, and reduced-motion disables nonessential animation. Maps remain interactive on touchscreen devices.

## Deploy

Build with `npm run build` and publish `dist/` to your preferred static host. Test satellite credentials and public imagery/OSM provider limits against your production domain.

## Git

```bash
git init
git add .
git commit -m "fix: repair scroll story and verified place media"
```

## New: Hotel → Activity Trip Planner

Open `#/planner`. First choose a hotel (search, public-review highlight sorting, location proximity and personal nightly quote budget), then choose an activity (category, price, proximity). The map previews the straight-line connection. **Google Maps Directions** opens an external route planner with the selected origin/destination and mode, where Google computes actual travel time and route distance.

The site does not fabricate hotel prices: budget filters work with individual USD nightly quotes the visitor records in their browser. Booking links allow users to check current rates. Activity budget controls apply only to explicitly USD-labelled price fields; filter is by advertised starting price. Read [TRIP_PLANNER_GUIDE.md](TRIP_PLANNER_GUIDE.md) for full details and test steps.

## Featured places in Analytics

Analytics now focuses on selected well-known places with published Tripadvisor review count and rating snapshots (date: 2026-11-04), plus activity categories and listed starting prices. It does **not** claim to measure visitor volume or to rank every place. Each spotlight links its listing source. Update the snapshot file `src/data/publicSpotlights.ts` when needed.
