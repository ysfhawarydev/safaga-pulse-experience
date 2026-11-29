# Task 6 browser evidence

Screenshots are from the local production build in Chromium, then resized and grouped. [Release matrix and measurements](../../RELEASE_READINESS.md)

| Screenshots | What the frames show |
| --- | --- |
| [Landing scenes](landing.webp) | English desktop horizon, reef, shore and atlas preview. |
| [Entrance, streets and relief](entrance-street-relief.webp) | Two sampled frames of the CSS entrance, followed by live OpenFreeMap streets and live Mapzen relief with building extrusions. |
| [Mobile and facilities](mobile-and-facilities.webp) | Arabic narrow photo details, simulated provider outage, Safaga Central Hospital category pin and the Safaga ferry precinct photographic pin. The detail and facility imagery is locally bundled. The outage uses an HTTP 503 fixture. |
| [Geographic buffer and road objectives](geographic-and-road.webp) | A 5 km WGS84 buffer, followed by the shortest and fastest routes to the same selected hotel. Both routes use the bundled Safaga graph over live OpenFreeMap. |
| [Cross-category routing and motion](cross-category-and-motion.webp) | Arabic mobile hotel-to-activity and activity-to-hotel legs on the bundled graph, reduced-motion English place details with a fixture basemap, and the Arabic landing opening. |

The two route objectives, map styles, locale and provider states are independently exercised in code. No satellite image was captured. Pose, terrain, labels and cartography may differ with later provider snapshots.
