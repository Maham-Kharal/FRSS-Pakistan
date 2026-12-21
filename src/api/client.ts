/**
 * All requests to the backend go through this file. Pages never call fetch() themselves.
 * With VITE_USE_MOCK=true the fake API (MSW) answers these requests in the browser;
 * with VITE_USE_MOCK=false they go to the real FastAPI backend. Nothing else changes.
 */
import type {
  AnalysisJob, AnalysisRequest, Alert, BurnDistrict, DatasetStats, DistrictFilter, DistrictLayers,
  FireQuarter, FireYear, LandCoverShares, ModelResult, Period, QuarterStat,
  ReportFile, Square, SquareLayers, SquaresGeo, Summary, TrendPoint,
} from "./types";

const BASE = import.meta.env.VITE_API_URL ?? "/api";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText} on ${path}`);
  return res.json() as Promise<T>;
}

const q = (params: Record<string, string | undefined>) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][]).toString();
  return s ? `?${s}` : "";
};

export const api = {
  summary: (district: DistrictFilter, period: Period) => request<Summary>(`/summary${q({ district, period })}`),
  squares: (district: DistrictFilter = "All") => request<Square[]>(`/squares${q({ district })}`),
  squaresGeo: () => request<SquaresGeo>(`/squares/geo`),
  square: (cell: string) => request<Square>(`/squares/${cell}`),
  timeseries: (cell: string) => request<QuarterStat[]>(`/squares/${cell}/timeseries`),
  forestTrend: (district: DistrictFilter) => request<TrendPoint[]>(`/forest/trend${q({ district })}`),
  fireByYear: () => request<FireYear[]>(`/fire/by-year`),
  fireByQuarter: () => request<FireQuarter[]>(`/fire/by-quarter`),
  burn2022: () => request<BurnDistrict[]>(`/fire/burn-2022`),
  landCover: () => request<LandCoverShares>(`/landcover?period=2025_Q3`),
  districtLayers: () => request<DistrictLayers>(`/layers/districts`),
  squareLayers: (cell: string) => request<SquareLayers>(`/layers/${cell}`),
  datasetStats: () => request<DatasetStats>(`/dataset/stats`),
  models: () => request<ModelResult[]>(`/models`),
  alerts: () => request<Alert[]>(`/alerts`),
  reports: () => request<ReportFile[]>(`/reports`),
  startAnalysis: (body: AnalysisRequest) => request<AnalysisJob>(`/analysis`, { method: "POST", body: JSON.stringify(body) }),
  analysisJob: (id: string) => request<AnalysisJob>(`/analysis/${id}`),
  /** Sends a Sentinel-2 GeoTIFF (multipart). In the demo only the file name is sent, so a big file is not copied in the browser. */
  upload: async (file: File) => {
    const form = new FormData();
    if (import.meta.env.VITE_USE_MOCK === "true") form.append("name", file.name); else form.append("file", file);
    const res = await fetch(BASE + "/uploads", { method: "POST", body: form });
    if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText} on /uploads`);
    return res.json() as Promise<{ id: string }>;
  },
};
