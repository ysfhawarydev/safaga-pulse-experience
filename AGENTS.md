# Safaga Pulse Experience

## Repository safety

- Check `git rev-parse --show-toplevel`, `git status --short --branch`, and `git remote -v` before edits or publication. Write only in the independent `safaga-pulse-experience` checkout. Its only authorized GitHub destination is `ysfhawarydev/safaga-pulse-experience`.
- Treat `ysfhawarydev/safaga-pulse`, its local checkouts, branches, data, integrations, Vercel project, and `https://safaga-pulse.vercel.app/` as read-only. Keep production account credentials, local dotenv files, and Vercel linkage out of this project.
- Keep the new repository private while it contains the supplied diagrams and until publication rights for data and assets are confirmed. Before pushing, verify the destination and its visibility, scan staged files and reachable history for secrets, and review files for sensitive data. Commit only scoped work. Publish or deploy only with user authorization and verified project isolation.
- Test with bundled data, stubs, or dedicated nonproduction resources. Provision independent keys, storage, analytics, and hosting if introduced. Scope browser keys to approved origins. Keep server secrets out of `VITE_` variables, Git, and logs.

## Implementation and quality

- Use [PROJECT_BRIEF.md](PROJECT_BRIEF.md) for scope, [PROJECT_STATUS.md](PROJECT_STATUS.md) for the active task, and [the GIS matrix](docs/GIS_WORKFLOW.md) for acceptance. Work one milestone at a time. Preserve useful records and existing user edits.
- Reuse the React, TypeScript, Vite, and MapLibre baseline where it fits. Keep dataset provenance and stable UIDs. Validate coordinates and external payloads at boundaries. Keep provider-dependent map and routing behavior isolated and testable.
- Treat unverified data, missing values, straight-line distances, and routing objectives explicitly. Use licensed images with credits. Honor keyboard navigation, visible focus, responsive layouts, Arabic RTL and English LTR, and reduced motion.
- Run `npm run verify:data`, `npm run verify:planner`, `npm run typecheck`, and `npm run build` for applicable changes. Add focused acceptance checks for new behavior and record commands, results, and blockers.
