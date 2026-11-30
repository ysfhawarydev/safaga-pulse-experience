# Regional driving routes

## Runtime and objective

A static Vercel deployment can serve the hashed graph and the dedicated browser worker. The first driving request loads both. Computation happens on the device, including snapping a GPS origin. Routing requires no API key, routing server, subscription or per-request charge. Static hosting and bandwidth remain subject to the chosen hosting plan.

The standard OSRM Route API documents a fastest route. Its returned distance alone cannot establish a shortest-distance result. Preparing and hosting distinct OSRM profiles would require a service. Hosted openrouteservice also imposes endpoint limits. The bundled graph gives this fixed study area explicit weights, reproducible results and one batched search per objective. [OSRM Route API](https://project-osrm.org/docs/v5.24.0/api/#route-service) · [openrouteservice hosted limits](https://giscience.github.io/openrouteservice/hosted-api-restrictions)

## Source and scope

The derived graph is © OpenStreetMap contributors, available under ODbL 1.0. The panel offers the same downloadable database and attribution used for the calculation. The place workbooks remain separate. The annual Geofabrik Egypt archive provides a stable input with an OSM replication timestamp of 1 January 2026 at 21:21:30 UTC. The graph covers 26.43–27.52° N and 33.58–34.16° E, with a margin around the explorer's accepted origin rectangle. It contains 77,049 original road nodes, 85,607 adjacent-node segments and five prohibited directed turns. [Egypt extract](https://download.geofabrik.de/africa/egypt.html) · [OSM copyright](https://www.openstreetmap.org/copyright) · [Database license](https://opendatacommons.org/licenses/odbl/1-0/)

- Every segment connects consecutive nodes of an included way. Connectivity uses shared OSM node IDs. Crossing lines alone create no intersection. Both endpoints must be inside the extract. The snapshot may miss later closures, entrances, roads and restrictions. A detour outside its boundary is unavailable.
- The public-car profile includes motorway, trunk, primary, secondary, tertiary, unclassified, residential, living street, service and applicable links. It respects forward/reverse one-way tags, implied motorway/roundabout direction and directional access. More specific car access takes precedence. Private, delivery/customers-only and other restricted access, ambiguous one-way operation, conditional-access ways, construction, unapproved barriers, rough tracks, ferries and footpaths are excluded.
- The builder translates applicable via-node `no_*` and `only_*` relations, including same-way U-turn restrictions, into forbidden pairs of directed segments. It omits approaches for unsupported car restriction geometries, including via-way relations. The bundled extract had zero such omitted approaches. This profile has no departure-time or vehicle-dimension model.
- Lengths follow WGS84 road geometry and are stored to the millimetre. Estimated class speeds in km/h are motorway 85, trunk 70, primary 55, secondary 45, tertiary 35, unclassified/links 30, residential 25, service 15 and living street 10. Numeric posted limits, including directional limits and mph, cap these assumptions. Selected unpaved surfaces cap speed at 15 km/h. Time equals the sum of segment travel times. Traffic, waiting at signals and intersection delays are unmodeled.

## Calculation

1. A spatial grid locates candidate road segments. Each endpoint projects onto the nearest eligible segment within 40 m using local ellipsoidal scales. The search splits those segments at the projected positions and charges only the traversed fractions. Original and snapped positions are displayed separately. Off-road gaps add neither road length nor travel time. The island and reserve records have no verified mainland access points. Other marine records can only snap to local mapped roads under the same cap. For a selected destination only, a failed initial snap or route checks nearby mapped public roads within 350 m of either endpoint and prefers the closest candidate pair that yields a legal route. Candidate pairs must share a connected component, and the directed route still respects access and turn restrictions. The map labels gaps separately. These road points may differ from the actual entrances.
2. One Dijkstra search starts at the projected origin. Its state includes the incoming directed arc, so a prohibited turn cannot be taken by arriving on that arc. The priority is accumulated metres for shortest distance and accumulated seconds for fastest time. A target is settled when its least-cost arrival leaves the queue. Search continues until every snapped target settles or the reachable graph is exhausted.
3. Every eligible UID receives an outcome. Identical objective values use ascending stable UID. A direct request returns one winning road geometry. An explicit request preserves its selected UID. Ranking requests return costs without geometry. A missing snap or disconnected path is unreachable under the profile. A failed or incomplete batch cannot choose a winner.
4. The worker caches eight completed request combinations in memory, including direction, endpoint positions, exclusions, candidate list, purpose and objective. A superseding request terminates active work. Request revisions reject stale replies. Completed views restore their original paths through Back. Reset, directory exit and unmount dispose of the worker and its transient coordinates.

## Rebuild and independent verification

From the repository root, use Python 3.11+ with `osmium==4.2.0` and `geographiclib==2.1`. NetworkX 3.5 is needed only for the independent audit. The verified build used Python 3.14. The PBF SHA-256 is `f5096d634a69d82d65ac754291bd2f3b6e8a288595e5ac0925340604d921e219`. The application requires none of the Python tools at runtime.

```sh
curl -fL https://download.geofabrik.de/africa/egypt-260101.osm.pbf -o /tmp/egypt-260101.osm.pbf
python scripts/build-roads.py /tmp/egypt-260101.osm.pbf src/gis/roads/safaga.json.gz
python scripts/verify-road-profile.py
python scripts/verify-road-reference.py
npm run verify:gis
npm run build
node scripts/verify-road-browser.mjs
```

The browser check uses Playwright Core and Chromium. Set `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` when they are installed outside the project. It uses a fixture background style to make road-line pixels measurable. The graph, worker, geometry, metrics, state and UI come from the production build. No online routing provider participates.

The controlled graph tests cover a slower short path, a longer fast path, direct winners, restricted turns, one-way segment interiors, disconnected components and cancellation. The independent NetworkX audit globally projects endpoints and runs bidirectional Dijkstra on a separately constructed directed line graph. On the actual DUNE Red Sea ↔ Amarina Abu Soma pair, it compares both objectives, both costs and every geometry vertex in both directions. [Measured results](../PROJECT_STATUS.md)
