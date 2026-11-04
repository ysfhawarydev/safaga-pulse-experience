# TypeScript build fixes (November 4, 2026)

The following 4 compilation errors reported by TypeScript have been addressed:

1. `src/App.tsx`, two `story.ids.includes(...)` errors. The article IDs are a union of narrow readonly literal tuples; `Array.includes()` infers an unusably narrow argument type when called on the union. Replaced with `story.ids.some(id => id === place.properties.sourceId)`.
2. `src/components/MapExplorer.tsx`, `attributionControl: true` is not accepted by installed MapLibre GL JS versions. Replaced with `attributionControl: { compact: true }` to retain attribution.
3. `src/components/MapExplorer.tsx`, `showUserHeading` is not a supported `GeolocateControlOptions` key in the installed version; removed it. `trackUserLocation` remains enabled.

Run:

```bash
npm install
npm run verify:data
npm run typecheck
npm run build
npm run dev
```

The data is unchanged. These edits are specific to TypeScript compatibility; full installation/build must be tested locally with project dependencies installed.
