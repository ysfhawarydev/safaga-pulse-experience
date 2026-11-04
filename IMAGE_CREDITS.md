# Image provenance and editorial policy

This project uses a small, curated list of *real* regional and venue photography from Wikimedia Commons. See `src/lib/media.ts` for individual filenames, authors and file-page URLs. Review each file's live license and attribution requirements before commercial deployment.

Images of Safaga beaches, Middle Reef, Soma Bay, and Safaga port are **regional / editorial imagery**, used only as such. They are **not** photos of arbitrary hotels, diving clubs or operators.

Verified venue-specific matches currently curated:
- Menaville Safaga Hotel & Resort — `Safaga - panoramio (3).jpg`.
- Palm Royale Resort — `Palm Royale Waterfall (109206637).jpeg`.
- Lotus Bay Resort — `Lotus Bay-Menaville beach & palms - panoramio.jpg` (shared named beachfront).

For other venues, the UI uses a **unique coordinate-based design** instead of displaying an unrelated photograph. Place photos can be added to `src/lib/media.ts` after checking that they actually depict the named venue and that redistribution is permitted.

The photo files referenced in the source spreadsheet are identifiers only. Actual files weren't supplied. To use them, save the images under `public/photos/` and they will be picked up where applicable.

**Do not** use broad Wikimedia search results as venue photographs: search ranking is not proof that an image depicts the place. Do not claim visitor reviews, prices or ratings that weren't verified.
