# GIS workflow and acceptance matrix

Sources are [workflow-01.png](references/workflow-01.png) and [workflow-02.png](references/workflow-02.png). Both were inspected. The image references below use the upper center, left Activities lane, right Hotels lane, and lower cross-linking panel. Step numbers refer to workflow 02. The final column records verified behavior on the bundled regional road snapshot. Tests also use controlled graphs to isolate objective and restriction behavior.

| ID | Workflow 01 | Workflow 02 | Required behavior and acceptance check | Task 4 result |
| --- | --- | --- | --- | --- |
| GIS-01 | Top mandatory start | Step 1 | Require a valid origin before category search. Run separately with GPS and entered latitude/longitude. Decline GPS or enter invalid coordinates and confirm the user can recover to coordinate entry. | **Verified.** Four validated origins, denied GPS recovery and mandatory-origin checks continue to pass. |
| GIS-02 | Top category fork | Step 2 | Choose Activities or Hotels. Verify both branches start from the same active origin and only the chosen kind enters the result set. | **Verified.** Hotel, activity, subgroup and all-category candidate filtering continues to pass. |
| GIS-03 | Left defined range, right nearest place on the road | Step 3 in each lane | Both branches offer 100 m, 500 m, 1 km, 2 km, 3 km, 4 km, and 5 km. Exercise every option in both categories with inside and outside candidates. Preserve the Activities defined-range branch and the Hotels nearest-on-road branch. | **Verified.** Both categories pass all 14 preset-boundary tests. Direct road searches evaluate the full in-buffer candidate set. |
| GIS-04 | Side exits from both range boxes | Step 3 side exits | In both categories exercise each direct objective, Driving Time (fastest time) and Driving Distance (shortest distance). Draw the resulting route and show the full available sheet record for the result. Include a hotel fixture where the nearest road candidate depends on the selected objective. | **Verified.** Both direct objectives return the winner, full record, road geometry and costs. At Blue Aqua Diving Center, 31 of 43 nearby hotels were reachable. Shams Lodge won on distance and Hotel Ali Baba won on time. |
| GIS-05 | Both downward list and selection paths | Steps 4 and 5 | Show the in-range list. Select an activity or hotel in the list and display its data. Test each category including an empty result set. | **Verified.** Both categories retain in-range lists, complete record fields, explicit selection and empty-result recovery. |
| GIS-06 | Both lower network preference diamonds and route arrows | Step 6 | For an explicitly selected target in either category, offer both objectives and draw the road route from the current start to that exact target. Use a network fixture where the fastest path is longer than the shortest path and assert each geometry and its cost. | **Verified.** Exact DUNE Red Sea and Amarina targets in both directions matched independent NetworkX costs and geometry under both objectives. Chromium verified the switch and rendered line. |
| GIS-07 | Lower left, selected hotel as new start | Step 7, left B | Take the selected hotel as the new origin. Choose either a user-defined radius around the hotel or the nearest activity on the road. In each branch offer Driving Time and Driving Distance, display the activity data, and draw hotel → activity. Test both modes under both objectives with different winning candidates. | **Verified.** Selected hotel becomes the origin for numeric-radius and whole-category activity discovery. Both objectives pass on real data. Controlled branches give different winners. |
| GIS-08 | Lower right, selected activity as new start. Radius box literally says “radius around the hotel” | Step 7, right B. Radius box explicitly says “User-defined radius around activity” | Take the selected activity as the new origin. Offer the user-defined radius branch and the nearest hotel on the road branch. In each branch offer both objectives, display hotel data, and draw activity → hotel. Confirmed interpretation: center the geographic buffer on the selected activity. Test that the selected activity supplies the buffer center and the route origin. | **Verified.** Selected activity centers the hotel buffer and supplies the road origin. Both branch modes and objectives pass on real data. Controlled branches give different winners. |
| GIS-09 | Lower panel, both directions | Step 7, both B paths | Run hotel → activity → hotel and activity → hotel → activity without re-entering the initial origin. Assert each leg starts at the most recently selected record and uses that leg’s selected objective. | **Verified.** Real-network tests exercise both two-leg directions, both branch modes, changed objectives and restored routes. Arabic and English browser tests verify a round trip and Back. |

“Driving Time” and “Driving Distance” are optimization objectives over driveable roads. The radius is a spatial candidate buffer. The direct paths from step 3 and list-selection paths in steps 4–6 both require routing. For the direct Activities exit, the implementation selects the lowest objective cost among geographically eligible, reachable records once the entire batch is accounted for. Direct Hotels follows the same rule. Exact ties use ascending stable UID. The separate step 7 nearest-road branch considers the entire opposite category. Both directions also support a user-entered geographic radius.

Run `npm run verify:gis` for geographic and road-engine acceptance. Independent solver, browser and preprocessing checks are documented in [regional driving routes](ROAD_ROUTING.md).


## Task 5 · Atlas regression

| Case | Result on Task 5 |
| --- | --- |
| GIS-01 | Pass. Browser covers manual recovery, map, simulated GPS and workbook origins. The state suite covers permission denial and stale fixes. |
| GIS-02 | Pass. Both kinds and all categories use the selected origin. The map legend also controls list visibility. |
| GIS-03 | Pass. All 14 preset boundaries and the 1 km default remain verified. Geographic buffers paint independently of the road route. |
| GIS-04 | Pass. Both direct road objectives preserve full eligible candidates and select the verified winners. |
| GIS-05 | Pass. Both kinds retain selectable results and full workbook detail, including empty search recovery. |
| GIS-06 | Pass. Both explicit objectives use the unchanged graph, with expected path pixels and restored geometry across exit and style changes. |
| GIS-07 | Pass. Hotel-to-activity numeric-radius and nearest-road branches remain objective-specific. |
| GIS-08 | Pass. Activity-to-hotel branches retain the activity as both geographic center and route origin. |
| GIS-09 | Pass. Back restores the completed leg and its route. Reset, failure/retry and reopening are covered. |

See [Chromium screenshots](evidence/task-5/README.md) and [run details](../PROJECT_STATUS.md). The original workflows, 95 source records, workbooks and road graph were compared byte for byte with `579632f`.

## Task 5.1 · Enriched catalog regression

| Case | Result on Task 5.1 |
| --- | --- |
| GIS-01 | Pass. Existing GPS, manual, map and workbook-origin cases pass. The browser also starts a search at Safaga Central Hospital. |
| GIS-02 | Pass. New categories appear in the atlas legend and category selector. Hotel and activity searches keep their respective workbook candidates. |
| GIS-03 | Pass. The 14 hotel/activity preset boundaries and the 1 km default pass with the existing geographic engine. |
| GIS-04 | Pass. Existing full-set objective tests retain the verified shortest and fastest winners. All-category road-time ranking evaluates nearby facilities on the same graph. |
| GIS-05 | Pass. Workbook result lists and source records remain available. Facility details show provenance, localized names and unavailable data. |
| GIS-06 | Pass. Chromium verifies the real graph and path pixels before and after a basemap change. Tobia Island stays offshore and unreachable by car. |
| GIS-07 | Pass. Hotel-to-activity radius and nearest-road branches retain the selected objective and exclude facilities. |
| GIS-08 | Pass. Activity-to-hotel radius and nearest-road branches retain the activity origin and exclude facilities. |
| GIS-09 | Pass. The real-network round trips, changed objectives, Back and retry regressions pass. |

See the [enrichment data checks](DATA_ENRICHMENT.md) and [project verification record](../PROJECT_STATUS.md).
