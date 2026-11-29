# Atlas marker image coverage

| Record type | Catalog before → after | Records with verified photos | Category fallbacks after |
| --- | ---: | ---: | ---: |
| Hotels | 50 → 50 | 3 → 6 | 44 |
| Activities | 45 → 45 | 0 → 2 | 43 |
| Hospitals | 0 → 3 | 0 → 0 | 3 |
| Other facilities | 0 → 13 | 0 → 2 | 11 |
| **Total** | **95 → 111** | **3 → 10** | **101** |

Nine distinct source photographs supply ten records. The two Palm Royale UIDs are workbook aliases for the same venue. The Caribbean World and Safaga ferry terminal photos show the named resort grounds and ferry port precinct respectively. The water slides and passenger entrance are outside the frames.

## Verified thumbnails

| Stable UID | Depiction | Photographer | License |
| --- | --- | --- | --- |
| `hotel-010` | [Menaville Safaga Hotel & Resort](https://commons.wikimedia.org/wiki/File:Safaga_-_panoramio_%283%29.jpg) | romek61 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `hotel-021` | [Lotus Bay / Menaville beachfront](https://commons.wikimedia.org/wiki/File:Lotus_Bay-Menaville_beach_%26_palms_-_panoramio.jpg) | Piotr Piętka | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `hotel-018`, `hotel-022` | [Palm Royale Resort waterfall](https://commons.wikimedia.org/wiki/File:Palm_Royale_Waterfall_%28109206637%29.jpeg) | Dmitriy Soloduhin | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `hotel-019` | [Amwaj resort grounds (archive)](https://commons.wikimedia.org/wiki/File:Amwaj_Blue_Beach_Resort_%5E_Spa_Abu_Soma_-_panoramio.jpg) | ciochond | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `hotel-006` | [Magic Life Kalawy beachfront (2008)](https://commons.wikimedia.org/wiki/File:Kalawy_Magic_Life_01_2008.JPG) | Joadl | [CC BY-SA 3.0 AT](https://creativecommons.org/licenses/by-sa/3.0/at/) |
| `activity-016` | [Caribbean World resort grounds (archive)](https://commons.wikimedia.org/wiki/File:Hotel_Caribian_World_-_panoramio.jpg) | ebazyli | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `activity-026` | [The Breakers house-reef jetty](https://commons.wikimedia.org/wiki/File:Pier_in_the_Red_Sea_of_Soma_Bay%2C_Egypt_%2851223828649%29.jpg) | dronepicr | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| `osm-node-7231097549` | [Safaga port precinct (archive)](https://commons.wikimedia.org/wiki/File:Port_Safaga_01.jpg) | MatthiasKabel | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `osm-node-311399153` | [Soma Bay Marina waterfront](https://commons.wikimedia.org/wiki/File:Marina_Soma_Bay.JPG) | Simplex2 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |

The 18 local thumbnails total 113,486 bytes. Each is cropped, resized and re-encoded from a Commons source or its existing credited derivative. Adaptations retain the corresponding source license, including ShareAlike and the Austrian 3.0 license for the Kalawy photo. The [venue image manifest](../src/data/venue-images.json) records each checked association and license URL. The atlas exposes the author, source, license and changes with the local image in place details.

## Remaining photo backlog

1. **Medical facilities.** Obtain hospital and clinic photographs with written republication and adaptation permission. Prioritize Safaga Central Hospital and the DECO World clinic. Published medical news images had no verified reuse grant.
2. **Workbook photo references.** Recover image binaries and rights for the activities with supplied filenames. Continue with original photos from participating operators where an open license or written release is available.
3. **Remaining hotels and activities.** Check exact venue names and aliases, written permissions, and field photos. Resolve shared, duplicate and offshore workbook positions before using spatial proximity to match imagery.
4. **Other services.** Collect local images at the specific facility. The amenity database has no photo that passed venue, license and attribution review for these remaining sites.

The coverage pass used 12 Commons name batches covering all 95 original UIDs, nine successful geographic queries, and four regional/alias name batches. Three catalog name batches reached the result limit. The southernmost geographic query returned a Commons search error. Broad title matches, nearby photos and restricted sources were excluded from accepted associations. Workbook references alone provide no photo binary or license.

### Original UIDs pending a verified photograph

**Hotel (44).** `hotel-002`, `hotel-003`, `hotel-004`, `hotel-005`, `hotel-007`, `hotel-008`, `hotel-009`, `hotel-011`, `hotel-012`, `hotel-013`, `hotel-014`, `hotel-015`, `hotel-016`, `hotel-017`, `hotel-020`, `hotel-023`, `hotel-024`, `hotel-025`, `hotel-026`, `hotel-027`, `hotel-028`, `hotel-029`, `hotel-030`, `hotel-031`, `hotel-032`, `hotel-033`, `hotel-034`, `hotel-035`, `hotel-036`, `hotel-037`, `hotel-038`, `hotel-039`, `hotel-040`, `hotel-041`, `hotel-042`, `hotel-043`, `hotel-044`, `hotel-045`, `hotel-046`, `hotel-047`, `hotel-048`, `hotel-049`, `hotel-050`, `hotel-051`.

**Activity (43).** `activity-004`, `activity-005`, `activity-006`, `activity-007`, `activity-008`, `activity-009`, `activity-010`, `activity-011`, `activity-012`, `activity-013`, `activity-014`, `activity-015`, `activity-017`, `activity-018`, `activity-019`, `activity-020`, `activity-021`, `activity-022`, `activity-023`, `activity-024`, `activity-025`, `activity-027`, `activity-028`, `activity-029`, `activity-030`, `activity-031`, `activity-032`, `activity-033`, `activity-034`, `activity-035`, `activity-036`, `activity-037`, `activity-038`, `activity-039`, `activity-040`, `activity-041`, `activity-042`, `activity-043`, `activity-044`, `activity-045`, `activity-046`, `activity-047`, `activity-048`.
