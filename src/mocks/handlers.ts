/**
 * THE FAKE BACKEND (Mock Service Worker)
 * --------------------------------------
 * These handlers answer the website's /api requests inside the browser, using real project
 * data exported by scripts/export_mock_data.py into src/mocks/data. Each handler returns the
 * exact shape written in src/api/types.ts, so the real FastAPI backend can replace this file
 * later without any change to the pages.
 */
import { delay, http, HttpResponse } from "msw";
import type {
  Alert, BurnDistrict, DatasetStats, DistrictFilter, DistrictLayers, FireQuarter, FireYear, LandCoverShares,
  ModelResult, QuarterStat, ReportFile, Square, SquareLayers, SquaresGeo, Summary, TrendPoint,
} from "../api/types";
import squaresJson from "./data/squares.json";
import geoJson from "./data/squares_geo.json";
import tsJson from "./data/timeseries.json";
import trendJson from "./data/forest_trend.json";
import layersJson from "./data/layers.json";
import lcJson from "./data/landcover.json";
import fireJson from "./data/fire.json";
import { analysisHandlers } from "./analysis";

const squares = squaresJson as Square[];
const timeseries = tsJson as unknown as Record<string, QuarterStat[]>;
const trend = trendJson as Record<DistrictFilter, TrendPoint[]>;
// Picture addresses start with /layers/; on GitHub Pages the site lives in a sub-folder, so add the base path.
const layers = JSON.parse(JSON.stringify(layersJson).replaceAll('"/layers/', `"${import.meta.env.BASE_URL}layers/`)) as { districts: DistrictLayers; squares: Record<string, SquareLayers> };
const fire = fireJson as unknown as { firmsByYear: FireYear[]; byQuarter: FireQuarter[]; burn2022ByDistrict: BurnDistrict[] };
const SQUARE_KM2 = 5.12 * 5.12;

const inDistrict = (d: string | null) => (s: Square) => !d || d === "All" || s.district === d;
const wait = () => delay(250);                               // pretend the network takes a moment

export const handlers = [
  http.get("/api/summary", async ({ request }) => {
    await wait();
    const url = new URL(request.url);
    const district = (url.searchParams.get("district") ?? "All") as DistrictFilter;
    const period = url.searchParams.get("period") ?? "2025_Q3";
    const list = squares.filter(inDistrict(district));
    const series = trend[district];
    const now = series.find((t) => t.period === period)?.forestPct ?? null;
    const base = series.find((t) => t.period === "2019_Q3")?.forestPct ?? null;
    const burn = fire.burn2022ByDistrict.find((b) => b.district === (district === "All" ? "All" : district))!;
    const body: Summary = {
      district, period, squares: list.length, areaKm2: Math.round(list.length * SQUARE_KM2), images: list.length * 31,
      forestPct: now, forestPctChangeVs2019Q3: now !== null && base !== null ? Math.round((now - base) * 10) / 10 : null,
      fireDetections: fire.firmsByYear.reduce((a, y) => a + y[district === "All" ? "All" : district], 0),
      burned2022Km2: burn.dnbr_burned_km2, fireAffectedSquares2022: burn.fire_affected_squares, forestSource: "dynamic_world",
    };
    return HttpResponse.json(body);
  }),

  http.get("/api/squares/geo", async () => { await wait(); return HttpResponse.json(geoJson as SquaresGeo); }),
  http.get("/api/squares", async ({ request }) => {
    await wait();
    return HttpResponse.json(squares.filter(inDistrict(new URL(request.url).searchParams.get("district"))));
  }),
  http.get("/api/squares/:cell", async ({ params }) => {
    await wait();
    const s = squares.find((x) => x.cell === params.cell);
    return s ? HttpResponse.json(s) : HttpResponse.json({ detail: "Square not found" }, { status: 404 });
  }),
  http.get("/api/squares/:cell/timeseries", async ({ params }) => {
    await wait();
    const t = timeseries[params.cell as string];
    return t ? HttpResponse.json(t) : HttpResponse.json({ detail: "Square not found" }, { status: 404 });
  }),

  http.get("/api/forest/trend", async ({ request }) => {
    await wait();
    const d = (new URL(request.url).searchParams.get("district") ?? "All") as DistrictFilter;
    return HttpResponse.json(trend[d] ?? trend.All);
  }),

  http.get("/api/fire/by-year", async () => { await wait(); return HttpResponse.json(fire.firmsByYear); }),
  http.get("/api/fire/by-quarter", async () => { await wait(); return HttpResponse.json(fire.byQuarter); }),
  http.get("/api/fire/burn-2022", async () => { await wait(); return HttpResponse.json(fire.burn2022ByDistrict); }),
  http.get("/api/landcover", async () => { await wait(); return HttpResponse.json(lcJson as LandCoverShares); }),

  http.get("/api/layers/districts", async () => { await wait(); return HttpResponse.json(layers.districts); }),
  http.get("/api/layers/:cell", async ({ params }) => {
    await wait();
    const l = layers.squares[params.cell as string];
    return l ? HttpResponse.json(l)
      : HttpResponse.json({ detail: "Map images for this square come from the backend (not in the demo data)." }, { status: 404 });
  }),

  http.get("/api/dataset/stats", async () => {
    await wait();
    const body: DatasetStats = {   // numbers from Stage 3 (sample_list_v1.csv, tiles_v1_index.csv, point_split_v1.csv)
      parts: [
        { split: "train", squares: 286, images: 8866, usableOptical: 6008, usableRadar: 6373 },
        { split: "val", squares: 51, images: 1581, usableOptical: 1120, usableRadar: 1184 },
        { split: "test", squares: 85, images: 2635, usableOptical: 1754, usableRadar: 1885 },
      ],
      tiles: { train: 2896, val: 524, gaptest: 384 },
      referencePoints: { development: 120, finalTest: 480 },
    };
    return HttpResponse.json(body);
  }),

  http.get("/api/models", async () => {
    await wait();
    const body: ModelResult[] = [
      { name: "Dynamic World mask", input: "label (baseline)", stage: null, accuracy: 94.7, f1Forest: null, status: "reference", note: "Preliminary: 95 first-pass development points" },
      { name: "Random Forest", input: "Sentinel-2", stage: 5, accuracy: null, f1Forest: null, status: "planned" },
      { name: "U-Net", input: "Sentinel-2", stage: 6, accuracy: null, f1Forest: null, status: "planned" },
      { name: "U-Net", input: "Sentinel-1 + 2", stage: 6, accuracy: null, f1Forest: null, status: "planned" },
      { name: "Radar-only model", input: "Sentinel-1", stage: 7, accuracy: null, f1Forest: null, status: "planned" },
      { name: "Land-cover U-Net", input: "Sentinel-2", stage: 9, accuracy: null, f1Forest: null, status: "planned" },
    ];
    return HttpResponse.json(body);
  }),

  http.get("/api/alerts", async () => {
    await wait();
    const top = [...squares].sort((a, b) => a.fireRank - b.fireRank).slice(0, 3);
    const mans = fire.burn2022ByDistrict.find((b) => b.district === "Mansehra")!;
    const body: Alert[] = [
      ...top.map((s, i): Alert => ({ id: `fire-${s.cell}`, kind: "fire", level: i < 2 ? "high" : "medium", cell: s.cell,
        title: `Fire cluster · ${s.cell}`, detail: `${s.district} · ${s.fireDays} fire-pixel-days since 2019` })),
      { id: "burn-2022", kind: "burn", level: "info", title: "Burned area mapped", detail: `2022 season · ${mans.dnbr_burned_km2} km² in Mansehra` },
      { id: "data-2026Q3", kind: "data", level: "info", title: "New quarter processed", detail: "2026 Q3 · 422 squares · Sentinel-2 + Sentinel-1" },
    ];
    return HttpResponse.json(body);
  }),

  http.get("/api/reports", async () => {
    await wait();
    const body: ReportFile[] = [
      { id: "protocol", title: "Study protocol", description: "The rules R1 – R13 we follow, from data preparation to results", format: "PDF", size: "PDF", date: "2026-12-20", kind: "report" },
      { id: "roadmap", title: "Research roadmap", description: "The 14 research stages and the website part, with their status", format: "PDF", size: "PDF", date: "2026-12-20", kind: "report" },
      { id: "stage3", title: "Stage 3 – Data Preparation Report", description: "Splits, quality rules, stable labels, training tiles", format: "PDF", size: "41 pages", date: "2026-12-19", kind: "report" },
      { id: "stage4", title: "Stage 4 – Fire Analysis Report", description: "Fire detections, burned land 2022, method checks", format: "PDF", size: "27 pages", date: "2026-12-19", kind: "report" },
    ];
    return HttpResponse.json(body);
  }),

  ...analysisHandlers({ squares, geo: geoJson as SquaresGeo, timeseries, detail: layers.squares }),
];

