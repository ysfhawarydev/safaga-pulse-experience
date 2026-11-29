# Safaga Pulse opening

The approval milestone covers **The Coordinates of Paradise** and the arrival at **The Living Geography**. The atlas remains available from the opening header and the link after the relief.

## Local preview

```sh
npm ci
npm run build
npm run preview -- --port 4362 --strictPort
```

Open [English](http://127.0.0.1:4362/en/) or [Arabic](http://127.0.0.1:4362/). Scroll down to descend over the bay and reverse to return to the chart. The scroll cue also links directly to the relief for keyboard users.

## Design and implementation

One WebGL 2 mesh moves from an oblique chart to a low aerial view. The camera, contour opacity, surface shading, and atmosphere derive from native scroll position. Real geographic annotations use the same perspective projection as the terrain. A separate portrait camera frames the coastline above the text, while the Arabic layout reverses the reading order and keeps the geography in place.

The renderer is deferred, caps its pixel budget, and draws on demand. Both stills come from the same terrain renderer and support reduced motion, unavailable WebGL and disabled JavaScript. The pre-rendered pages retain bilingual metadata, alternate URLs and structured data. Builds without the independent origin use `noindex`.

Visual references included [National Geographic's Into the Amazon](https://www.gladeye.com/work/into-the-amazon) for terrain-led storytelling and [The Atlas of Moons](https://www.commarts.com/webpicks/atlas-of-moons) for projected annotation and editorial hierarchy.

## Geographic sources

- Elevations use [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), accessed 29 November 2026. Global GMTED2010 and SRTM terrain data courtesy of USGS. Global ETOPO1 terrain data from NOAA. The assets resample zoom-12 Terrarium tiles over 33.61°–34.22° E and 26.52°–26.99° N.
- The landing uses the existing OpenStreetMap-derived shoreline from OpenFreeMap and OpenMapTiles under ODbL. The original file and its download are retained. © OpenStreetMap contributors.
- Contains modified Copernicus Sentinel data 2025. Sentinel-2 L2A true-color scenes [36RWQ](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_36RWQ_20251110_0_L2A) and [36RXQ](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_36RXQ_20251110_0_L2A), acquired 10 November 2025, are mosaicked, resampled and color graded under the [Copernicus Sentinel data license](https://ewds.climate.copernicus.eu/licences/ec-sentinel).
- Surface lighting, haze and water reflection are artistic treatments. Vertical relief is exaggerated 1.95–2.4×. The water appearance illustrates the coastline and shallow areas. Use the atlas for geographic search and routing.

The tracked build assets can be recreated with `python scripts/build-expedition-assets.py /path/to/terrarium-tiles` using NumPy, Pillow and Rasterio. Name the input tiles `x-y.png` from `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{x}/{y}.png` for x = 2430–2437 and y = 1728–1734. The script uses public Sentinel COG overviews by HTTP range request and also accepts two local TCI files with `--scene`. The four stills were captured from Chromium at the two ends of the same camera path.

## Verification

Base commit `922bb8dd8740ab1cf9fd1afe4dc2085dda23645c` matched GitHub's independent `main`.

- TypeScript, the production build, static metadata, licensed downloads, data integrity, and trip planner checks passed.
- The enrichment, GIS, and road suites passed all 77 assertions. The catalog, workbooks, routing graph and implementation, atlas components, and atlas CSS match the base commit.
- Chromium verified English and Arabic at 1920, 1440, 1024, 768, 390, and 320 px. Checks covered native wheel and emulated touch, no horizontal overflow, quiet rendering while still, matching terrain pixels on reverse scroll, keyboard chapter links, atlas launch and focus restoration, reduced motion, unavailable WebGL, and disabled JavaScript. Scoped axe checks at 1440 and 390 px reported zero violations.
- Chromium atlas regressions passed at eight locale/viewport combinations. Live OpenFreeMap tiles and glyphs plus terrain requests passed in both languages at 1440 px. Road and enrichment browser checks passed in both languages.
- Firefox passed mobile functional smoke checks in both languages using the HTML fallback. A separate axe run flagged an existing generic atlas container label when WebGL is unavailable. The installed WebKit build could not launch because host libraries were missing.

Run `node scripts/verify-expedition-browser.mjs` against the local preview with Playwright and Chromium available. `PLAYWRIGHT_MODULE`, `AXE_PATH`, and `EXPEDITION_EVIDENCE` set the optional local test paths.
