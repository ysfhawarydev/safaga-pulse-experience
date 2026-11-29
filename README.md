# Safaga Pulse Experience

An Arabic-first cinematic journey along Egypt’s Red Sea coast, with an interactive map of the workbook-derived places. The project uses React, TypeScript, Vite and MapLibre.

## Local development

Use Node.js 22.12 or newer.

```bash
npm ci
npm run dev
```

Vite prints the local address. Use `/` for Arabic or `/en/` for English.

```bash
npm run verify:data
npm run verify:planner
npm run typecheck
npm run build
npm run verify:landing
npm run preview
```

## Navigation

The landing has four chapters anchored at `#surface`, `#reef`, `#shore` and `#atlas`. Open the interactive map from the atlas chapter. The lazy-loaded tools still support these hash links on either locale page.

| Link | Tool |
| --- | --- |
| `#/explorer` | Map, filters and place selection |
| `#/place/activity-004` | Example place profile |
| `#/planner` | Hotel and activity planner |

The landing uses documented photographs of the region. Venue photography and data provenance are described in [IMAGE_CREDITS.md](IMAGE_CREDITS.md) and [DATA_QUALITY.md](DATA_QUALITY.md). See [PROJECT_STATUS.md](PROJECT_STATUS.md) for verification and current blockers. Follow [AGENTS.md](AGENTS.md) for repository isolation and publication.

## Satellite map

1. In [MapTiler Cloud API keys](https://cloud.maptiler.com/account/keys/), create a browser key for this independent project. Set **Allowed HTTP origins** to the approved hostnames. For local testing with a separate development key, add `127.0.0.1` if you use the repository’s default Vite host.
2. Copy `.env.example` to the ignored `.env.local` in this checkout and set `VITE_MAPTILER_KEY`. Restart Vite. For future hosting, set the same variable in the independent host’s build environment and rebuild. The browser receives the key, so use an origin-restricted key and keep account credentials out of the variable.
3. Open the atlas and switch to Satellite. Check imagery and linked provider credits at mobile and desktop widths. For a Free account, add the linked MapTiler logo to the satellite view before enabling it publicly. Check the account plan against the intended use. An empty key disables Satellite and avoids MapTiler requests. Street, Light and Dark use OpenFreeMap. [MapTiler attribution requirements](https://docs.maptiler.com/guides/map-design/attribution/add-attribution/)

See [MapTiler’s browser-key instructions](https://docs.maptiler.com/guides/developer/credentials/api-key/). In-atlas road routing uses the bundled graph and works independently of the basemap. [Road-routing details](docs/ROAD_ROUTING.md)

## Hotel and activity planner

Open `#/planner`. First choose a hotel (search, public-review highlight sorting, location proximity and personal nightly quote budget), then choose an activity (category, price, proximity). The map previews the straight-line connection. **Google Maps Directions** opens an external route planner with the selected origin/destination and mode, where Google computes actual travel time and route distance.

The site does not fabricate hotel prices: budget filters work with individual USD nightly quotes the visitor records in their browser. Booking links allow users to check current rates. Activity budget controls apply only to explicitly USD-labelled price fields; filter is by advertised starting price. Read [TRIP_PLANNER_GUIDE.md](TRIP_PLANNER_GUIDE.md) for full details and test steps.
