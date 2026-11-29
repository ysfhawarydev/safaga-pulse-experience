# Task 5 Chromium evidence

Screenshots are from the production build served locally in Chromium using SwiftShader. The street, relief, label and route screens use live sources. The preview and recovery cases use the bundled shoreline, provider fixtures, or deliberately failed requests. The routing worker in both runs uses the unchanged regional road graph.

| Screen | Evidence |
| --- | --- |
| Fullscreen entrance | [Early expansion](entrance-135.webp) · [Map reveal](entrance-420.webp) |
| Desktop, 1440 px | [English workspace](desktop.webp) · [Cluster members](cluster.webp) · [Unselected photographic pins](photo-pins.webp) · [Relief and 3D buildings](relief.webp) · [Arabic legend](legend-ar.webp) |
| Tablet, 820 px | [English workspace](tablet.webp) · [Arabic map-click origin](map-origin-ar.webp) |
| Mobile, 390 px | [Arabic workspace](mobile-ar.webp) · [Arabic place detail](mobile-detail-ar.webp) |
| Narrow mobile, 320 px | [Arabic live workspace](narrow-ar.webp) · [Provider failure with bundled shoreline](provider-fallback-ar.webp) |
| Geographic search and routing | [Nearby results and geographic buffer](nearby-buffer.webp) · [Shortest distance](shortest-route.webp) · [Fastest time](fastest-route.webp) · [Arabic mobile fastest route](mobile-route-ar.webp) |
| Repeated legs | [Hotel to activity](hotel-to-activity-ar.webp) · [Activity to hotel](activity-to-hotel-ar.webp) |

The two entrance images seek the actual CSS animation at 135 and 420 ms for reproducibility. The live provider response was delayed for these two captures so the local shoreline and scan remain visible. Images are WebP encodings of the browser captures.
