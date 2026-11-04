# Commands

```bash
# 1. Extract archive wherever you keep projects
unzip safaga-geoatlas-trip-planner.zip
cd safaga-geoatlas-trip-planner
code .

# 2. On Arch Linux with NVM
nvm use 24

# 3. Install and run
npm install
npm run dev

# 4. Verify and build
npm run verify:data
npm run verify:planner
npm run typecheck
npm run build
npm run preview

# 5. Git
git init
git add .
git commit -m "feat: add sourced destination analytics and hotel-to-activity trip planner"
```

Create `.env.local` if you want MapTiler satellite tiles:

```ini
VITE_MAPTILER_KEY=YOUR_MAPTILER_BROWSER_KEY
```

Site path: `http://127.0.0.1:5173/` (or the actual Vite port displayed).

Routes:
`#/`, `#/planner`, `#/explorer`, `#/analytics`, `#/directory`, `#/articles`, `#/methodology`, `#/place/activity-004`.
