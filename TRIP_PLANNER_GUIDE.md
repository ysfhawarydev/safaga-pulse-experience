# Trip Planner — user guide and data semantics

## What is new

- New `#/planner` route and nav item; entry points on Home, Map selection, Hotel profiles and Activity profiles. Deep links `#/planner?hotel=<uid>` and `#/planner?activity=<uid>` select a place.
- Hotel search; sort by public review highlights, name, distance from current browser location (requires user consent), and distance to selected activity.
- Hotel budget filter operates on **user-entered USD nightly quotes** stored in the user's browser (`localStorage`). The 50 hotel records have no room rates. It does not query Booking live rates and cannot filter hotels without personal quotes by price. Booking link opens the hotel's search for current options.
- Activity category, search, max straight-line distance from selected hotel, USD starting-price filter, and sorting by proximity, price, public review spotlights or name.
- Price parsing only handles strings explicitly denominated in dollars (`$` or `USD`). A bare number (e.g. `25`) is **not** assumed to be USD. Filtering by max price uses the **lower bound** of a given range (starting price), not a guaranteed final quote.
- Route preview connects the selected hotel and activity with a **dashed straight line**. Distance is computed locally with the Haversine formula. This is not a navigable path. Google Maps Directions link passes both coordinates as origin and destination and specifies driving or walking; Google determines route distance, availability and ETA. Some offshore destinations may have no driving directions.
- Some hotels share coordinates; nearest rankings are provisional and can change after GIS survey corrections.

## Analytics

- Featured hotel and activity **public review counts** and ratings on curated Tripadvisor listing snapshots, checked 2026-11-04, visible via links in each spotlight tile. Counts are **not live**, **not visitor counts**, and **not a comprehensive ranking** of Safaga.
- Included snapshot references and venue ID links in `src/data/publicSpotlights.ts`.
- Activity type chart is a count of mapped venues (not popularity). USD starting-price chart only uses explicitly USD-labelled values.

## Verification

```bash
npm install
npm run verify:data
npm run typecheck
npm run build
npm run dev
```

On the site verify:
1. Select hotel, then choose activity and confirm the straight-line distance changes.
2. Click Google Maps Directions and confirm origin/destination match chosen places; Google determines road distance.
3. In the Hotel list, save a personal quote and apply USD max budget to filter.
4. Click `Near me` with location permission and verify hotel order changes.
5. Filter activities by Category, max km and starting USD price.
6. Try hotel/article profiles, Analytics and map flow in Arabic and English and test at 390px width.

No server is required. Geolocation is browser-local; quote data remains in local storage.
