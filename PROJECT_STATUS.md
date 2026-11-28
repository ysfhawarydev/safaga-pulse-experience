# Project status

## Task 4 · Regional road routing · 28 Nov 2026

- **Acceptance.** GIS-01 through GIS-09 pass for the bundled public-car network. Direct discovery, explicit routing, ranking and repeated hotel/activity legs use objective-specific road costs. The explorer distinguishes an unreachable endpoint from a failed evaluation and restores completed routes on Back. [Acceptance matrix](docs/GIS_WORKFLOW.md)
- **Real route.** DUNE Red Sea → Amarina Abu Soma is 5,081.059 m and 622.026 estimated seconds under shortest distance, or 5,409.143 m and 520.448 seconds under fastest time. The reverse routes are 6,310.527 m / 620.037 s and 6,406.663 m / 607.968 s. Independent NetworkX bidirectional Dijkstra matched all four costs and all 101, 93, 125 and 125 geometry vertices respectively.
- **Real discovery.** Within 5 km of Blue Aqua Diving Center, all 43 hotels were evaluated and 31 were reachable. Shams Lodge Water Sports Resort minimized road length at 1,277.466 m. Hotel Ali Baba minimized estimated driving time at 168.795 s along 1,769.489 m of roads.
- **Verification.** All 71 JavaScript GIS tests passed (46 foundation and 25 road tests), plus four Python preprocessing tests and four independent real-route comparisons. English desktop and Arabic mobile Chromium runs checked real route pixels, objective switches, style reload, cross-category discovery, Back, rankings, failed graph loading and retry. The basemap and optional display overlays used fixtures. Routing used the actual bundled graph. No live provider responses or observed traffic times were used.
- **Performance.** On this host, 182 uncached 5 km objective batches across workbook origins took 31.9 ms median and 44.3 ms p95 with the graph initialized. Local Chromium cold click-to-metrics took 285 ms in English and 229 ms in Arabic. The on-demand database is 1,250,828 bytes compressed, the worker is 5.47 kB minified (about 2.62 kB gzip), and deferred explorer JS is 28.08 kB gzip (Task 3 was 25.99 kB). Initial landing JS remains 1.70 kB gzip and CSS 3.24 kB gzip.
- **Release checks.** Data, planner, bilingual static landing, four-width landing browser regression, typecheck and production build passed. The dependency audit returned zero advisories. All 95 source records, both workbooks, diagrams, landing source and the dependency lockfile match the Task 3 baseline. Vite still reports the existing deferred MapLibre chunk-size warning.
- **Limits.** Coverage and durations reflect the 1 January 2026 OSM snapshot, supported restrictions, modeled car speeds and a 40 m snap limit. Unmapped or offshore access and detours outside the graph are unavailable. Production needs only static asset delivery and a browser with workers and gzip stream decompression. Routing adds no recurring service fee. [Data, license, profile and rebuild commands](docs/ROAD_ROUTING.md)


## Task 3 · GIS core, spatial search and ranking · 28 Nov 2026

- **Implemented.** The bilingual explorer accepts consented GPS, decimal coordinates, a map click or a workbook place as the origin. It supports all-category and category-specific WGS84 search, seven geographic radii, custom cross-category radii, nearest geographic selection, full source records, origin replacement, back and reset. Both hotel/activity directions start their next leg at the selected record. Road requests distinguish direct discovery, explicit targets and ranking.
- **Acceptance.** GIS-01, GIS-02 and GIS-05 pass. GIS-03 and GIS-07 through GIS-09 have verified geographic and state behavior. GIS-04 and GIS-06 have fixture-tested request contracts. All live road selection, route geometry and objective verification remain pending Task 4. [GIS matrix](docs/GIS_WORKFLOW.md)
- **Tests.** `npm run verify:gis` passed 46/46 tests. Coverage includes the 14 hotel/activity preset boundaries, independent WGS84 reference distances, numeric radii, cost comparability, missing values, empty lists, both cross-category modes, both objectives, repeated legs and stale responses. `npm run verify:data`, `npm run verify:planner`, `npm run typecheck`, `npm run build` and `npm run verify:landing` passed. Registry-backed `npm audit` reported zero vulnerabilities.
- **Browser.** Chromium exercised the English desktop and Arabic mobile GIS workflows with fixture map tiles and simulated location permissions. Both covered denial and recovery, all four origin methods, manual validation, source details, custom radius, both cross-category directions and unavailable road metrics. Pixel checks confirmed the geographic buffer outline after a basemap change in each locale. The existing landing regression passed in both languages at 1440, 820, 390 and 320 px, including keyboard, reduced motion, no-JavaScript content and legacy navigation checks.
- **Data.** All 95 source features, both spreadsheets and both reference images match baseline `c120b14`. The dataset has 50 hotels, 45 activities, zero hospitals, eight rating snapshots and 40 unitless activity price entries. Shared coordinates, the northern outlier, missing translations, source photos and current comparable prices remain enrichment gaps.
- **Delivery.** GeographicLib 2.2.0 loads with the explorer. MapLibre remains pinned to 6.20.0. Landing JS is 3.79 kB minified / 1.70 kB gzip and CSS is 10.65 kB / 3.24 kB gzip. Vite retains its size warning for the deferred map chunk. [Architecture and coverage decisions](docs/ARCHITECTURE.md)


## Task 2.1 · Security and integration checkpoint · 28 Nov 2026

- Pinned MapLibre GL JS 6.20.0, the verified stable release. GHSA-jrc7-96c5-q579 affects versions through 6.4.0 and was patched in 6.4.1. Registry-backed `npm audit --json` returned zero vulnerabilities across the dependency tree. [Release](https://github.com/maplibre/maplibre-gl-js/releases/tag/v6.20.0) · [Advisory](https://github.com/advisories/GHSA-jrc7-96c5-q579)
- Vite serves the separate MapLibre 6 worker as a hashed asset shared by the lazy explorer and planner. Initial JS remains 3.79 kB minified / 1.70 kB gzip and CSS remains 10.65 kB / 3.24 kB gzip. The deferred map chunk is 1,225.20 kB / 325.48 kB gzip, and the worker is 556.63 kB / approximately 159.33 kB gzip. Vite still warns about chunk size.
- Live OpenFreeMap Liberty rendered Safaga streets, coastline, markers and visible OpenFreeMap, OpenMapTiles and OpenStreetMap attribution in Chromium. The style and six vector tile requests returned HTTP 200. One glyph request returned HTTP 404. Optional road and area overlays used fixtures for this run. MapTiler Satellite remained disabled because no browser key is configured. Its unauthenticated style request returned HTTP 403, so satellite imagery and attribution could not be checked.
- Chromium fixture checks passed for marker rendering and clicks, place selection and profiles, map entry and return focus, style changes, and the planner hotel deep link, activity selection, canvas and directions link in both locales. Landing interactions, reduced motion and no-JavaScript content passed.
- Build, typecheck, data, planner and static landing checks passed. All 95 records and both GIS diagrams match the Task 2 commit byte for byte.

## Task 2 · Cinematic landing complete · 28 Nov 2026

- Verified the clean independent checkout at `/home/Hawary/Projects/safaga-pulse-experience`, the Task 1 preparation commits and both reference diagrams. The sole remote is `ysfhawarydev/safaga-pulse-experience`, which GitHub confirmed is private. The tracked environment template has no key.
- The Arabic and English landing pages tell the same four-part story with verified local photographs, CSS scroll motion and a workbook-derived plot. Articles, Discover, Analytics and Directory resolve to landing chapters. The map, profiles and planner load on demand. See [architecture](docs/ARCHITECTURE.md) and [photo credits](IMAGE_CREDITS.md).
- Chromium screenshots and interaction checks covered 1440×900, 820×1180, 390×844 and 320×700 in both locales. Checked scene navigation, image loading, scroll-driven transforms, horizontal overflow, keyboard skip and focus, reduced motion and static rendering with JavaScript disabled. Corrected shoreline framing, tool launch with external fonts blocked, and map panel direction and action wrapping.
- The explorer loaded in both languages with a WebGL canvas and provider fixtures. Verified style switching, filters, place selection, profile and planner deep links, and return focus to the atlas. Live map tiles, overlays and satellite were outside fixture coverage.
- `npm run verify:data`, `npm run verify:planner`, `npm run typecheck`, `npm run build`, `npm run verify:landing` and `git diff --check` passed. The repository has no lint script. Initial JavaScript is 3.79 kB minified / 1.70 kB gzip and initial CSS is 10.65 kB / 3.24 kB gzip. Vite retains the size warning for the deferred MapLibre chunk.
- The production dependency audit reported a critical advisory for the retained MapLibre version. Verify a patched version and provider behavior before publishing. [GitHub advisory](https://github.com/advisories/GHSA-jrc7-96c5-q579)

## Task 1 · Local preparation complete

- Production source checkout: `/home/Hawary/Downloads/safaga-geoatlas-trip-planner`. Clean `main` at `e4e0ad2f4dab99b3fe76371f1c9c88a3907f6485`, matching its tracking ref and GitHub’s current `main`. The supplied `safaga-geoatlas-final-polish` folder had an empty sandbox-visible `.git`, so the verified checkout was used as the source.
- Independent checkout: `/tmp/safaga-pulse-experience`, selected because the Downloads sibling path is outside writable roots. Independent Git objects and Git directory, full reachable `main` history retained (one upstream commit). The original remote was removed before checkout. Source dotenv, hosting linkage, generated output and dependencies were excluded from the import. The original checkout’s refs, status and on-disk fingerprint (all files except node_modules) were checked before and after. No production resources were changed.
- GitHub creation and push blocked. Proposed target is private `ysfhawarydev/safaga-pulse-experience` because the supplied diagrams and asset rights warrant restricted access. GitHub returned 404 for the target to the connected account. The connector supports repository reads but lacks repository creation. CLI access to api.github.com failed and CLI credentials could not be verified. Browser host unavailable. Local copy has no remote. Verify the new repository’s visibility and ownership before adding a remote or pushing.
- Inspected both diagrams, preserved their original PNGs under `docs/references/`, and traced both branches. The activity-to-hotel radius center discrepancy is recorded in GIS-08. See [GIS workflow](docs/GIS_WORKFLOW.md).
- A pattern-based review covered all 45 unique blobs in the imported history, including workbook XML and relationship parts. No credential candidates were detected. Tracked environment template is blank. No reusable credentials or Vercel metadata were imported. The production deployment SHA, hosting configuration, and billing remain unverified.

## Baseline · 28 Nov 2026

| Check | Result |
| --- | --- |
| Lockfile install | Pass with Node 24.22.1 and npm 11.19.1 using existing npm cache, offline, with install scripts disabled. |
| `npm run verify:data` | Pass. 95 unique UIDs and numeric coordinate pairs. |
| `npm run verify:planner` | Pass. Google URL construction, straight-line distance, USD parsing and planner deep links. |
| `npm run typecheck` and `npm run build` | Pass. JS 1,924.09 kB minified / 528.15 kB gzip, CSS 156.45 kB / 28.60 kB gzip. Vite warns about chunks over 500 kB. |
| `npm run preview -- --port 4197 --strictPort` | Blocked by loopback bind permission. Browser smoke tests, live map/media, and runtime UX remain unverified. |
| `npm audit --omit=dev` | Advisory lookup blocked by npm registry DNS. No conclusion on current package advisories. |
| Other checks | No lint, general test, browser suite or tracked CI configuration. Public production URL could not be fetched from this session. |

## Task 1 handoff

The preparation work cleared local landing-page implementation. Direct-path tie-breaks remain open before GIS acceptance. Provider selection, asset rights and commercial hosting require separate decisions before public launch.


## Task 1.1 · Persistence and publication

- Verified the independent checkout, both commits through preparation commit `be053fc`, all five preparation documents, and both PNG fingerprints. The copy remains at `/tmp/safaga-pulse-experience`. The preferred `~/Projects/safaga-pulse-experience` destination is read-only in this session and the connected development host is offline. Retain the temporary copy until the permanent copy is verified.
- GitHub CLI could not reach api.github.com. The intended repository remains private upon creation. Verify the authenticated owner, repository visibility, and sole remote before pushing.
- Chrome 157 is installed. The sandbox blocked headless launch at Crashpad and previously blocked Vite loopback binding. No cached Playwright installation was found in the checked paths. Browser testing is unverified on the development host.
- GIS-08 now requires the selected activity to be the geographic buffer center for hotel discovery. Both diagram labels remain recorded.
