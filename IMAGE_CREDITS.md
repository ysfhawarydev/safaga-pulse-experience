# Image provenance and editorial policy

This project uses a small, curated list of *real* regional and venue photography from Wikimedia Commons. See the [venue image manifest](src/data/venue-images.json) for original filenames, creators, source URLs, licenses and place UIDs. Review each file's live license and attribution requirements before commercial deployment.

The cinematic landing serves responsive WebP versions of the following regional photographs. The display resizes, crops and color-grades the photographs. Each scene identifies its location and the footer links the originals and licenses.

| Scene | Source | Attribution |
| --- | --- | --- |
| The horizon | [Pier in the Red Sea of Soma Bay, Egypt](https://commons.wikimedia.org/wiki/File:Pier_in_the_Red_Sea_of_Soma_Bay,_Egypt_(51223828649).jpg) | dronepicr, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| The reef | [Middle Reef in the Red Sea near Safaga, Egypt](https://commons.wikimedia.org/wiki/File:Middle_Reef_in_the_Red_Sea_near_Safaga,_Egypt_(51223823409).jpg) | dronepicr, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| The shore | [Safaga.jpg](https://commons.wikimedia.org/wiki/File:Safaga.jpg) | Thomas Depenbusch (Depi), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |

Instrument Serif and Noto Naskh Arabic are distributed under the SIL Open Font License. Their notice files are in [public/film/fonts](public/film/fonts).

Nine venue photographs appear on ten catalog records. Two preserved workbook UIDs refer to Palm Royale and share one photograph. The [atlas image coverage](docs/IMAGE_COVERAGE.md) records their source, license, author and thumbnail edits. The atlas uses category symbols for records without verified photos.

The photo files referenced in the source spreadsheet are identifiers only. Actual files weren't supplied. To add one, establish the reuse rights and venue association, then register it in the venue image manifest and build the local WebP sizes.

**Do not** use broad Wikimedia search results as venue photographs: search ranking is not proof that an image depicts the place. Do not claim visitor reviews, prices or ratings that weren't verified.

## The Living Coordinates

The arrival sky and sea are procedural. The distant silhouette is derived from the same Safaga-area elevation grid used in the terrain views. The dive chapter uses an original generated illustration processed with a runtime water shader. It depicts a plausible reef environment and does not represent a named reef, underwater survey, or any of the selectable venues. The activity and hotel imagery uses the venue manifest above. The shoreline chart derives from the existing ODbL shoreline and road preview with contour lines derived from the Mapzen elevation grid.
