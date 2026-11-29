# Safaga Pulse — The Living Coordinates

The full bilingual landing builds on `eca9f72` in `redesign/living-coordinates`.

## Run privately

From the checkout, install dependencies if needed with `npm ci`, then run:

```sh
npm run build
npm run preview -- --port 4376 --strictPort
```

Open [English](http://127.0.0.1:4376/en/) or [Arabic](http://127.0.0.1:4376/). The separate built preview starts with `python3 -m http.server 4376 --bind 127.0.0.1` inside its unpacked folder and needs no Node installation. The bundled road network runs locally. Street tiles still use OpenFreeMap. The independent origin is unset, so preview pages carry `noindex`.

## Interaction design

| Chapter | Progression | Touch, keyboard and reduced motion |
|---|---|---|
| Arrival | An elevation-derived skyline sits behind moving, reflective water. Pointer disturbance decays after input. The opening type reveals once. | Touch adds a local disturbance. Navigation links provide access without pointer effects. Reduced motion shows the rendered still. |
| Geographic discovery | Native scroll tilts and lowers the camera from topographic chart to coastal relief. Projected labels follow the viewport. The same position gives the same camera on reverse. | Touch uses native scrolling. Chart and Relief buttons jump to their scroll positions. Without WebGL the rendered endpoints crossfade. Reduced motion shows the relief still. |
| Beneath the Red Sea | The illustrated waterline travels upward as the visitor scrolls, then reverses. Refraction, caustics and suspended particles move independently. | Hotspot buttons work by touch or keyboard and link to real atlas locations. Reduced motion keeps the reef image and hotspot controls. |
| Eastern Desert | Scroll drives a westward perspective change across the DEM, changing the view and exposing interior ridges. Reversing returns along the same camera path. | Native touch and keyboard scrolling drive the same path. A graded render is available as the fallback. |
| Activities | Drag rotates the gallery through the curated activity records. Each new foreground frame changes its record and locator link. | Horizontal pointer drag preserves vertical touch scrolling. Arrow keys and labelled buttons turn the gallery in either direction. Reduced motion changes the selection without the transition. |
| Stays | Selecting a hotel changes the verified image, coordinates and proximity tether to the nearest workbook activity. | Each row is a native toggle button. The visible name and distance update with selection in both locales. |
| Route lab | Origin, category and radius update a WGS84 buffer and results. Comparing routes draws the selected objective’s geometry from the bundled network. | Native selects, range and buttons work on touch and keyboard. Radius and route selection update immediately. |
| Atlas | The field chart aligns into view and plot points strengthen as the visitor approaches. The atlas expands from the chart bounds into the existing workspace. | The main link activates the workspace with click, tap or Enter. Back or Escape restores the scroll position and launcher focus. Reduced motion opens the workspace immediately. |
| Footer | The coastline chart shifts with scroll. A pointer trace highlights its geography. | The credits disclosure and return links work by touch and keyboard. Reduced motion shows a static chart. |

## Implementation and provenance

The SSR landing keeps locale metadata and readable content without scripts. Three discovery panels hydrate near their section. Water suspends offscreen and supports a Canvas 2D fallback. Terrain draws on demand and shares its elevation and satellite textures. The route worker and MapLibre load on demand.

The existing GIS search, graph, datasets, workflow documents and application styles were reused. The atlas entry accepts an optional existing place UID to open its ordinary details panel. The arrival skyline and the field chart are generated from the existing GIS-derived assets by `scripts/build-field-chart.py`. See [asset credits](../IMAGE_CREDITS.md) and the local [data licenses](/data-licenses.html).

HorizonX’s public Hadal and Crest clips informed the waterline and reflected-light treatments. Immersive Motion’s public editor informed the relationship between depth and movement. The public galleries and descriptions for Alder & Stone, Oceanic, PYRA, Altura, Vigil and Stillform informed the changing layouts, mobile framing and chapter pacing. Interactive product walkthroughs and fullscreen tool previews were either unavailable or membership-restricted.

## Verify

```sh
npm run verify:data
npm run verify:planner
npm run verify:gis
npm run verify:enrichment
npm run verify:landing
node scripts/verify-expedition-browser.mjs
```

The browser test accepts `PLAYWRIGHT_MODULE`, `CHROMIUM_PATH`, `RELEASE_PREVIEW`, optional `AXE_PATH` and `EXPEDITION_EVIDENCE`. Set `EXPEDITION_BROWSER=firefox PREVIEW_FILES=dist` for response-fixture testing without a listening server. The fixture supplies an empty basemap and serves the exact built code, images and road database.
