# Task 5.1 Chromium screenshots

The photos, hospital and facility records, and general road ranking shown here come from the production build. The road results come from the bundled graph and the cartography comes from the live OpenFreeMap style. English uses 1440 × 900 and Arabic uses 390 × 844. Screenshots are compressed to WebP.

| View | English | Arabic |
| --- | --- | --- |
| Safaga Ferry Terminal photograph and pin | [Desktop](en-ferry-photo-pin.webp) | [Mobile](ar-ferry-photo-pin.webp) |
| Safaga Central Hospital with a category symbol | [Desktop](en-hospital-details.webp) | [Mobile](ar-hospital-details.webp) |
| All-category search from the hospital with road-time ranking | [Desktop](en-all-category-routing.webp) | [Mobile](ar-all-category-routing.webp) |

Run the bilingual checks after `npm run build`. Set `PLAYWRIGHT_MODULE` if Playwright Core is available outside this project. The default uses a basemap fixture.

```sh
ATLAS_LIVE=1 ATLAS_EVIDENCE=/tmp/safaga-enrichment-evidence node scripts/verify-enrichment-browser.mjs
```
