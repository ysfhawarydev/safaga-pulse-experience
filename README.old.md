# Safaga Geo Atlas — React + TypeScript + MapLibre

A frontend-only bilingual (English + Arabic, RTL/LTR) GIS tourist explorer using **the two supplied Excel workbooks**, transformed into 95 GeoJSON point features. No app backend or database is needed to view the data.

## Requirements

- VS Code
- Node.js **24 LTS** recommended; Node.js >=22.12 supported
- Internet access for basemap tiles, font loading, and Google Maps Directions
- A browser with WebGL enabled

## Run in VS Code

```bash
# 1. Extract safaga-gis-vscode.zip, then:
cd safaga-gis-vscode

# 2. Install packages (only the first time)
npm install

# 3. Start the development server
npm run dev

# Open the URL printed by Vite, normally http://127.0.0.1:5173/
```

### Optional satellite imagery

The **Streets / Light / Dark** layers work without an API key using [OpenFreeMap](https://openfreemap.org/). Satellite requires a separate licensed imagery provider. This implementation uses MapTiler.

```bash
cp .env.example .env.local
```

Then open `.env.local` and set:

```dotenv
VITE_MAPTILER_KEY=YOUR_MAPTILER_BROWSER_KEY
```

Get your key at https://cloud.maptiler.com/. Restart `npm run dev`. The Satellite button will now enable. Restrict browser keys to your domain at the provider; all `VITE_` variables are **public** to users by design, never put private server credentials in them. MapTiler usage may require billing depending on your traffic and plan.

### Commands

```bash
npm run dev         # development server
npm run typecheck   # TypeScript validation
npm run build       # TypeScript + optimized static files in dist/
npm run preview     # preview compiled website locally
```

Deploy `dist/` to any static host (Vercel, Netlify, Cloudflare Pages). Use `npm run build` as your build command and `dist` as your output folder.

## Layout

```text
safaga-gis-vscode/
├── .env.example                 # optional satellite key
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── DATA_QUALITY.md              # original source limitations
├── src/
│   ├── main.tsx
│   ├── App.tsx                    # page, filters, place list
│   ├── styles.css                # premium responsive design
│   ├── types.ts
│   ├── lib/
│   │   ├── i18n.ts               # English + Arabic UI translations
│   │   └── places.ts             # filtering + map links
│   ├── components/
│   │   ├── MapExplorer.tsx       # MapLibre GIS map + layers + marker clustering
│   │   ├── PlaceDetails.tsx      # selected location information + directions
│   │   └── Analytics.tsx         # charts derived from filters
│   └── data/
│       └── locations.geojson    # 95 original spreadsheet records
└── public/
```

## Actual Google Maps-like features

- Pan, zoom, compass rotation, fullscreen, locate-me (with browser permission), map scale
- Street, light, dark basemap switching (no map API key)
- Optional satellite imagery via MapTiler browser key
- Marker clustering, clicking clusters to zoom, colored hotel/activity points
- Place search, activity/hotel filters, verification & price-presence filters
- Click a record/marker to fly to it and see its Excel data
- Coordinates, contact, price, duration as supplied; original source links
- Ambiguous coordinates: 19 hotel records share identical points; detail panel lists co-located locations rather than inventing a position
- Directions and place-view links **open Google Maps**. Route calculation and traffic are not computed by this frontend; those are external Google Maps features.
- Arabic/English interface switch, RTL/LTR layout. Original record values are not translated or changed.
- Charts recompute when filters change

## Dataset integrity / limitations

This is a functional starter, not a certified GIS analysis. `DATA_QUALITY.md` documents known issues. In particular:

- 95 total locations; 45 activity records + 50 hotel records.
- Hotel data lacks prices, descriptions, ratings, and verification statuses.
- Multiple hotels share coordinates — marker positions need the GIS engineers' confirmation.
- The spreadsheet provides **points**, not roads, boundaries, polygons, or route networks. For real road-network analysis, obtain GeoJSON/GeoPackage/shapefile data from the engineers.
- Source descriptions are sometimes mixed Arabic/English. Labels are translated, not the original content; commission editorial translations for a fully localized publication.
- Price strings are inconsistent; charts intentionally do not compute average prices.

## Map provider & production notes

The basemap requires internet access. OpenFreeMap publishes free public styles but offers no guarantee of enterprise-grade uptime. For client production, evaluate traffic, service availability, attribution requirements, licensing and provider contingencies; MapTiler/Mapbox/MapTiler Server are alternatives. Respect map attribution. Geolocation usually requires HTTPS (localhost works for development). External Google Maps links open in a separate browser tab.

MapLibre documentation: https://maplibre.org/maplibre-gl-js/docs/
OpenFreeMap: https://openfreemap.org/quick_start/
MapTiler Maps API: https://docs.maptiler.com/maplibre/

## Suggested Git commands

```bash
git init
git add .
git commit -m "feat: initialize bilingual Safaga GIS explorer"
```

Store the original Excel workbooks separately, and regenerate `src/data/locations.geojson` after engineers correct their spreadsheet records.
