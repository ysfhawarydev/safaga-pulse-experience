# Safaga GIS data quality audit

Source files: `Safaga_Data(1).xlsx` and `Safaga_hotels(1).xlsx`.
The prototype intentionally preserves the original records and does not automatically geocode or correct locations.

## Coverage

- **45** activity and tourism records (Excel rows 4–48)
- **50** hotel records (Excel rows 2–51)
- **95** records have numeric or parseable coordinates (stored in GeoJSON as `[longitude, latitude]`)
- **23** distinct coordinate pairs among 50 hotel records
- **28** activities are explicitly marked `Verified = Yes`; **17** are blank (not necessarily false)
- **44** activities contain a source URL, **39** a contact, **40** a price field, **13** a photo reference and **6** a JSON-file reference

## Issues that need engineer review

1. The `SNK006` activity ID appears twice. Stable app `uid`s are created by Excel row; the original IDs are preserved as `sourceId`.
2. Nineteen hotel records share exactly `(33.944, 26.765)`. The prototype marks them as shared coordinates. Their positions may be approximate or placeholders; this cannot be established from Excel alone.
3. Eight boat-trip records store longitude/latitude as numeric text; these were parsed into actual numbers without changing values.
4. `WND006` (Element WATERSPORTS), `(33.6591, 27.435)`, lies considerably north of the other data points. Confirm whether this should be part of the project.
5. Prices have incompatible patterns: bare numbers, USD-labelled values, and ranges. Do not compute an average price until units and semantics are standardized.
6. The column called `Duration` mixes opening hours, trip duration, and irregular strings. Do not calculate average duration from this field.
7. Several categories encode multiple activities and use inconsistent spacing. This prototype assigns a derived display group; the original category is retained.
8. The hotel workbook has no descriptive, pricing, contact, image, or verification columns. Those details cannot be shown without new sources.
9. Photo IDs and JSON file names are references, not embedded image or JSON content. Associated files were not supplied.
10. All location data is points. No road networks, route edges, boundaries, polygons, elevation or study area geometry are included.
11. Descriptions are primarily English, while some activity names/types combine Arabic and English. A complete bilingual content experience requires translated fields; this prototype localizes the interface without inventing translations for records.

## Production recommendations

Verify exact positions with GIS specialists, obtain documented data provenance and usage rights, add bilingual editorial content and actual image assets, normalize prices/hours, and obtain additional GeoJSON/GeoPackage/shapefile data for routes or polygons. Display an update timestamp only once a trustworthy date is supplied.
