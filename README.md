# FRSS Pakistan – Frontend

Website of the FYP **"Forestry Remote Sensing System: An AI-Based Platform for Forest Monitoring and Change Detection in Pakistan"**.

The whole frontend works **now**, without a backend, database or trained models. A fake API in the browser
(Mock Service Worker) answers every request with **real project data** exported from our dataset.

## Live demo

**https://hafsasuke11.github.io/frss-pakistan/** – published from the `gh-pages` branch with `npm run deploy` (script `scripts/deploy_pages.sh`). `docs_ci/deploy.yml.example` is a GitHub Actions version for automatic publishing (needs a login with the `workflow` permission). It runs with the demo data (mock API in the browser), so it needs no server.

## Run it

```bash
npm install        # first time only
npm run dev        # open http://localhost:5173
```

The website opens on the Home page. There is no sign-in: the website is open and read-only.

## Local redesign (three main pages)

The original study data, mock API and map assets are preserved. The homepage uses an animated, real Sentinel-2 image from the project (Mansehra, summer 2025); reduced-motion settings disable the animation. The original green, white and muted-orange colour tokens remain unchanged. No chatbot or AI API key is required.

| Page | Address | What it does |
|---|---|---|
| Home | `/` | Concise introduction, study coverage, animated satellite imagery and entry points to analysis. |
| Analyse | `/analyse` | Custom analysis: search/coordinates, box selection, advanced GeoTIFF upload, dates and outputs. Existing map layers and historical fire tools are available in tabs, with district trends, fire history and burned-area slider. |
| About | `/about` | Methodology, expandable dataset and research details, model evaluation status, team, FAQ and district CSV export. |

Older addresses including `/maps` and `/fires` redirect to the corresponding Analyse view. The mock API provides real exported reference statistics, not trained-model predictions. Custom results are square-weighted approximations; new-area model analysis, including uploaded-image inference, is unavailable in demo mode. Detailed imagery exists for six sample squares, though all 422 have outlines and statistics. No live fire alerts are provided.

## How the code is organised

```
src/
  api/types.ts      THE API CONTRACT – the shape of every piece of data
  api/client.ts     the only place that calls fetch(); one function per endpoint
  api/hooks.ts      React Query hooks used by the pages (loading, caching, errors)
  mocks/handlers.ts the fake backend (MSW) – same endpoints and shapes as the real one
  mocks/data/       real project data as JSON (made by scripts/export_mock_data.py)
  components/       Layout (top menu, footer), MapView (Leaflet), charts (Recharts), ui (shared building blocks)
  pages/            one file per page
  state/            selected district/period
public/layers/      map images (Web Mercator) for the demo squares and districts
scripts/            export_mock_data.py – rebuilds the mock data from Forest_Dataset + Fyp\research
```

## Connecting the real backend later

1. Build the backend (suggested: **FastAPI** + **PostgreSQL/PostGIS**, map images through **TiTiler**) with the endpoints listed
   in `src/api/client.ts` and the shapes in `src/api/types.ts`. FastAPI runs on port 8000.
2. In `.env.development` set `VITE_USE_MOCK=false`. Vite forwards `/api` to `http://localhost:8000` (see `vite.config.ts`).
3. Nothing in `pages/` changes. If a shape must change, change `types.ts` first; TypeScript will show every place to update.
4. When models are ready, the backend sets `forestSource: "model"` in `/api/summary` and returns model maps in `/api/layers/:cell`.

## Endpoints (contract)

| Method | Path | Returns |
|---|---|---|
| GET | /api/summary?district=&period= | `Summary` |
| GET | /api/squares?district= | `Square[]` |
| GET | /api/squares/geo | GeoJSON outlines |
| GET | /api/squares/:cell | `Square` |
| GET | /api/squares/:cell/timeseries | `QuarterStat[]` |
| GET | /api/forest/trend?district= | `TrendPoint[]` |
| GET | /api/fire/by-year · /by-quarter · /burn-2022 | fire tables |
| GET | /api/landcover?period= | `LandCoverShares` |
| GET | /api/layers/districts · /api/layers/:cell | map image URLs + bounds |
| GET | /api/dataset/stats · /api/models · /api/alerts · /api/reports | page data |
| POST | /api/analysis | `AnalysisJob` |
| GET | /api/analysis/:id | `AnalysisJob` |

## Notes

- Numbers are real (Stages 3 – 4). Forest, land-cover and change maps use **Dynamic World labels** until our models are trained;
  they are not ground truth. Model accuracy shows "—" until Stages 5 – 9.
- Base maps (Esri light grey, OpenStreetMap, Esri satellite) load from the internet; everything else works offline.
- `npm run build` checks all types and makes a production build in `dist/`.
