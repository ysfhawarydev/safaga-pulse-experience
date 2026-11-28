# Image provenance and editorial policy

This project uses a small, curated list of *real* regional and venue photography from Wikimedia Commons. See `src/lib/media.ts` for individual filenames, authors and file-page URLs. Review each file's live license and attribution requirements before commercial deployment.

The cinematic landing serves responsive WebP versions of the following regional photographs. The display resizes, crops and color-grades the photographs. Each scene identifies its location and the footer links the originals and licenses.

| Scene | Source | Attribution |
| --- | --- | --- |
| The horizon | [Pier in the Red Sea of Soma Bay, Egypt](https://commons.wikimedia.org/wiki/File:Pier_in_the_Red_Sea_of_Soma_Bay,_Egypt_(51223828649).jpg) | dronepicr, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| The reef | [Middle Reef in the Red Sea near Safaga, Egypt](https://commons.wikimedia.org/wiki/File:Middle_Reef_in_the_Red_Sea_near_Safaga,_Egypt_(51223823409).jpg) | dronepicr, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| The shore | [Safaga.jpg](https://commons.wikimedia.org/wiki/File:Safaga.jpg) | Thomas Depenbusch (Depi), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |

Instrument Serif and Noto Naskh Arabic are distributed under the SIL Open Font License. Their notice files are in [public/film/fonts](public/film/fonts).

Verified venue-specific matches currently curated:
- Menaville Safaga Hotel & Resort — `Safaga - panoramio (3).jpg`.
- Palm Royale Resort — `Palm Royale Waterfall (109206637).jpeg`.
- Lotus Bay Resort — `Lotus Bay-Menaville beach & palms - panoramio.jpg` (shared named beachfront).

For other venues, the UI uses a **unique coordinate-based design** instead of displaying an unrelated photograph. Place photos can be added to `src/lib/media.ts` after checking that they actually depict the named venue and that redistribution is permitted.

The photo files referenced in the source spreadsheet are identifiers only. Actual files weren't supplied. To use them, save the images under `public/photos/` and they will be picked up where applicable.

**Do not** use broad Wikimedia search results as venue photographs: search ranking is not proof that an image depicts the place. Do not claim visitor reviews, prices or ratings that weren't verified.
