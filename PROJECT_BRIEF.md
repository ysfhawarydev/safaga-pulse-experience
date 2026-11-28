# Safaga Pulse Experience

Create a cinematic tourism experience for Safaga with a fullscreen GIS explorer. Preserve useful geographic content and provenance from the original Safaga Pulse application. Keep this project, its eventual hosting, and its integrations independent under [AGENTS.md](AGENTS.md).

## Target experience

- One responsive cinematic landing page with premium animated scenes and a map entry that leads into a fullscreen experience through a 3D holographic transition. Remove Articles, Discover, and redundant public navigation. Carry useful place and geographic content into the new experience.
- Accept origins from user-authorized GPS, validated latitude/longitude, map click, or an existing place. Explore all available categories within a default 1 km radius with 100 m, 500 m, 1 km, 2 km, 3 km, 4 km, and 5 km presets.
- Rank results by distance, cost, rating, and duration. Define units and data provenance, label missing values, and distinguish straight-line proximity, network distance, route time, and experience duration. Provide genuinely shortest-distance and fastest-time road-network routes.
- Preserve both hotel/activity workflows and the ability to start a new search in either direction from a selected result. The supplied diagram branches and their acceptance cases are tracked in [docs/GIS_WORKFLOW.md](docs/GIS_WORKFLOW.md).
- Put available place-image thumbnails on markers, use category-specific symbols and an interactive legend, and expose all available public place information with provenance. Provide detailed cartography, satellite imagery, and supported 3D layers. Ensure unavailable imagery and unsupported modes have clear fallbacks.
- Deliver polished mobile and desktop UX, Arabic RTL and English LTR, accessibility including reduced motion and keyboard operation, crawlable landing content and metadata, strong performance, and secure integrations.

Task 1 covers isolation, audit, and preparation. The implementation sequence is described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
