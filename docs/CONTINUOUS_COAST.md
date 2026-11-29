# Safaga Pulse — Continuous Coast

The local `redesign/continuous-coast` branch starts at `fc9c176`.

## Preview

Run `npm run build` and `npm run preview -- --port 4377 --strictPort`. Open [English](http://127.0.0.1:4377/en/) or [Arabic](http://127.0.0.1:4377/). The portable archive contains the same built files. From its extracted directory, `python3 -m http.server 4377 --bind 127.0.0.1` serves both URLs.

## The continuous shot

The document anchors parameterize one timeline. A single animation-frame callback paints the camera, waterline, contour trace, chart and selected features into the same viewport canvas. The chapter markup stays in the document flow. Observers preload the appropriate assets and stop drawing when the landing is out of view or the atlas has focus.

| Handoff | Shared feature |
|---|---|
| Arrival → coastal survey | A common horizon and Safaga Bay datum carry the dissolving water view into the rising terrain. |
| Survey → reef | The reef mask takes its tilt from the projected shoreline. The coastal trace stays visible during the descent. |
| Reef → Eastern Desert | The mask reverses over the same shore before the camera pitches toward western ridges. |
| Desert → activities | The terrain flattens to north-up and the same coastal geometry becomes a field chart. The activity markers enter that projection. |
| Activities → stays → Route Lab | The coastline stays in the chart frame while the active marker, hotel tether and geodesic buffer take focus. |
| Route Lab → atlas → footer | The chart pulls back to the regional frame and darkens into the closing composition. The atlas action opens from the current position of the geographic datum. |

The map and shoreline use existing OSM-derived data. The relief uses the existing elevation model and Sentinel mosaic. The reef remains labeled as an illustration. Sixty terrain exposures were baked in Mesa from the same camera function used by WebGL. The fallback compositor aligns consecutive exposures around the geographic datum. To regenerate them with Mesa EGL, NumPy and Pillow available, run `python3 scripts/bake-continuous-terrain.py`. Public design references were [Hadal](https://horizonx.so/explore/hadal) for environmental overlaps and [Alder & Stone](https://horizonx.so/explore/alder-stone) for one page-wide timeline.

## Verification

Run `npm run verify:data`, `npm run verify:gis`, `npm run verify:enrichment`, `npm run verify:planner`, `npm run verify:landing`, `npm run typecheck` and `npm run build`. The browser test is `node scripts/verify-expedition-browser.mjs`. It checks the persistent canvas, matching scroll coordinates, camera inputs and pixels in both directions, atlas return behavior and feature selection. For Firefox response-fixture testing, set `EXPEDITION_BROWSER=firefox PREVIEW_FILES=dist` and point `PLAYWRIGHT_MODULE` at the installed Playwright entry point.

The desktop recording shows English LTR at 1440 × 900. The touch-sized recording shows Arabic RTL at 390 × 844. Both cover the opening, footer and return in one take. The browser captures exercise the composited fallback. Terrain, surface water and reef shaders passed standalone GLSL compilation and linking. Live WebGL and basemap rendering and physical-device swipes were outside the available browser environment. The pre-existing planner map requires WebGL2. Its entry link and standalone planner regressions were checked.
