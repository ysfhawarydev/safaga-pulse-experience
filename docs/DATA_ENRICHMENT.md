# Task 5.1 · Geographic and photographic enrichment

The atlas combines the original hotel and activity sheets with separate supplements. The workbook GeoJSON, both original spreadsheets, both diagrams and the road graph match Task 5 byte for byte. All 95 original UIDs remain available. The new facilities enter directory, legend, origin selection, radius search, details, general ranking and the same road worker. The seven distance presets, objective evaluation and 40 m endpoint limit still apply. The two dedicated cross-category workflows retain their original 50 hotel and 45 activity candidates.

| Coverage | Before | After |
| --- | ---: | ---: |
| Hotels | 50 | 50 |
| Activities | 45 | 45 |
| Hospitals | 0 | 3 |
| Clinics | 0 | 1 |
| Pharmacies | 0 | 1 |
| Restaurants and cafes | 0 | 5 |
| Transport facilities | 0 | 3 |
| Fuel stations | 0 | 2 |
| Public services | 0 | 1 |
| Total places | 95 | 111 |
| Records with verified venue photography | 3 | 10 |
| Records with a dated rating snapshot | 8 | 8 |
| Places with a directly comparable published base price | 0 | 3 |
| Places with at least one normalized publisher offer | 0 | 4 |
| Verified coordinate corrections | 0 | 4 |

## Sources and reproducibility

- [OpenStreetMap facility supplement](../src/data/safaga-facilities.json). Fourteen curated records from the 1 January 2026 Geofabrik Egypt snapshot, covering Safaga, the resort corridor and selected nearby regional healthcare. OSM node locations are mapped points. Closed ways use the midpoint of the footprint’s bounding box. This is a location estimate. The app provides an attribution and download link for the derived data under ODbL 1.0. English and Arabic labels include descriptive translations and transliterations. The dataset retains the mapped names and individual object links. [Snapshot](ROAD_ROUTING.md#source-and-scope) · [OSM attribution and license](https://www.openstreetmap.org/copyright)
- [Local facility supplement](../src/data/local-facilities.json). Safaga Central Hospital and DECO World are distinct facilities on the same campus. Positions are published reference points from Wikivoyage under CC BY-SA 4.0. Facility identity and public phone details were corroborated against the ministry and operator. The Chamber of Diving and Water Sports documents the clinic separately. Current medical hours, emergency capabilities and accessible entrances remain unverified. [Location references](https://de.wikivoyage.org/wiki/Saf%C4%81g%C4%81#Gesundheit) · [Ministry of Health](https://www.mohp.gov.eg/DynamicPages.aspx?page_id=35) · [CDWS directory](https://cdws.travel/medical-facilities/safaga/10) · [DECO World](https://decoworld.org/)
- [Coordinate corrections](../src/data/coordinate-corrections.json). The atlas uses the mapped resort point for TUI MAGIC LIFE Kalawy and the mapped main building for both preserved Palm Royale workbook aliases. OSM-derived positions are available under ODbL 1.0. Tobia Island uses the industry directory’s offshore dive-site point. The original points remain in the workbook data and are displayed with the reason, dates and source links. None of the corrected points is represented as a surveyed entrance. [Kalawy operator](https://www.magiclife.com/en/en/resort-holiday/egypt/hurghada/resort-details/) · [Palm Royale operator](https://www.palmroyaleresort.com/contact-us) · [CDWS dive sites](https://www.cdws.travel/divesites)
- [Publisher prices](../src/data/venue-prices.json). Five dated offers cover four activity records. Three two-dive boat base prices share a comparison basis in EUR per session. Equipment rental and a dated seven-night dive-and-stay offer carry separate service and billing units. The details retain inclusions, surcharges and travel dates where published. The 40 unitless workbook values remain visible as raw source data. Personal USD nightly estimates remain a separate basis. [MenaDive](https://www.menadive.com/unsere-preise/) · [Shams Diving Centers](https://shamsdivingcenters.com/shams-safaga-dc/shams-safaga-dc-price-list/) · [Ducks Safaga](https://www.ducks-safaga.com/price-list/) · [ORCA Safaga](https://www.orca-diveclubs.com/egypt/safaga)
- **Ratings.** Eight existing 4 November 2026 snapshots retain scale, source and review counts. This pass found no additional proven redistribution source. Missing rates and reviews remain unavailable. **Hours.** Cached OSM operating-hour tags were left out of the curated set where no current provider confirmation was obtained.

The national snapshot has SHA-256 `f5096d634a69d82d65ac754291bd2f3b6e8a288595e5ac0925340604d921e219`. The extract includes named nodes and closed ways. It yields 461 candidates. Review the selected IDs in the facility supplement against that candidate file. Skip unnamed, ambiguous or duplicate features. Two public Overpass requests failed, so the project uses the archived input.

```sh
python scripts/extract-safaga-facilities.py /tmp/egypt-260101.osm.pbf /tmp/safaga-facility-candidates.json
python scripts/search-safaga-commons.py /tmp/safaga-commons.jsonl
bash scripts/build-venue-thumbnails.sh path/to/inspected-source.jpg marker-basename
npm run verify:enrichment
```

The extractor uses the same PyOsmium dependency as the road build. The photo search uses the Python standard library, and thumbnail conversion uses ImageMagick. The atlas loads metadata with its deferred explorer chunk and serves photos locally when pins or details render. [Photo coverage and backlog](IMAGE_COVERAGE.md)

## Remaining research

Prioritize a confirmed exact entrance and licensed imagery for the medical facilities, a public pharmacy in Safaga town, independent coordinate checks for the workbook’s shared location groups, and current provider information for dated or missing fields. The geographic import is a curated selection. Public Overpass failure and the snapshot’s omission of some local features leave gaps. The optional satellite provider still needs an origin-restricted browser key for live imagery and credit verification. [Owner setup](../README.md#satellite-map)

## Place profiles and atlas cards

The 30 November 2026 pass reviewed all 111 catalog records. The [bilingual place details](../src/data/place-details.json) attach external evidence to 110 records. Bayt Alwahih retains its workbook listing because a separate location or operator could not be verified. Each profile and atlas card shows the category, activity or service, price, duration and coordinates. Prices are scoped to the published offer, and some are dated. Check-in, opening hours and activity duration are separate fields. Room rates can depend on dates and party size. A price without a confirmed public tariff or billing unit is identified as such.

Seven corrections in this pass use operator, OpenStreetMap or GeoNames references. The dossier describes each reference and its accuracy. Pins that remain on workbook data carry a separate accuracy label. The directory, place profiles and planner use the corrected positions. Record IDs, workbook contents, the road network and cost-ranking bases are preserved.

Use `npm run verify:enrichment` to check the sourced fields, catalog linkage and coordinate evidence. Use `npm run build` and `npm run verify:landing` to check both language builds.

## Roadside rest stops

The directory includes three additional roadside stops, taking the total to 114. One stop is tagged as a rest area in OpenStreetMap. Two are named roadside cafeterias in Google Maps. The rest-stop data includes provider links and the hours published for Qased Karim. The 86 km stop near Al-Hassani falls outside the local road graph. The current list covers mapped stops that can be reached through that graph. Empty place fields are omitted in the directory, profiles and nearby selection.

`npm run verify:enrichment` checks that all three stops appear in the rest-stop category and that each has a route from Safaga. The OpenStreetMap record is available from the atlas data and licenses page.
