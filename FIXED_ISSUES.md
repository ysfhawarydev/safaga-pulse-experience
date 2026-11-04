# Fixed issues in this release

1. **Blank landing scroll section**: fixed the root cause (`overflow-x:hidden` on the outer app created a sticky-breaking scrolling ancestor), exempted the home route from the route entrance transform, and rebuilt the sticky scene viewport. The frame index now uses an accurate scroll calculation and matches the five frame buttons. Reduced-motion behavior and mobile layouts are accounted for.
2. **Repeated unrelated card photos**: removed broad Commons image searches. Individual venue cards use exact, hand-curated venue photos where available; all others render unique visual artwork based on the record name and coordinates. No image is passed off as a particular venue without a defensible match.
3. **Broken gallery layout**: replaced the dynamic image waterfall with a small, aspect-controlled grid. Image references are checked for actual image content before display; failed photos are removed gracefully. When no reliable venue photo is available, the profile renders one clean, place-specific location visual.
4. **Image credits**: updated `IMAGE_CREDITS.md` with the matched file names and regional-versus-venue distinction.

## Checks

Run:

```bash
npm run verify:data
npm run typecheck
npm run build
npm run dev
```

Browser QA on layout mockups confirmed the cinematic stage remained in the viewport throughout the long scroll at 1365×850 and 390×844, without horizontal overflow. Full Vite/React browser testing still needs local dependencies.
