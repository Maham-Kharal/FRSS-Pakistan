// React Query hooks: each page asks for data with one line, e.g. const { data } = useSquares("Mansehra").
// React Query caches answers, shows loading states and retries failed requests.
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { AnalysisRequest, DistrictFilter, Period } from "./types";

export const useSummary = (d: DistrictFilter, p: Period) => useQuery({ queryKey: ["summary", d, p], queryFn: () => api.summary(d, p) });
export const useSquares = (d: DistrictFilter = "All") => useQuery({ queryKey: ["squares", d], queryFn: () => api.squares(d) });
export const useSquaresGeo = () => useQuery({ queryKey: ["squaresGeo"], queryFn: api.squaresGeo, staleTime: Infinity });
export const useSquare = (cell?: string) => useQuery({ queryKey: ["square", cell], queryFn: () => api.square(cell!), enabled: !!cell });
export const useTimeseries = (cell?: string) => useQuery({ queryKey: ["ts", cell], queryFn: () => api.timeseries(cell!), enabled: !!cell });
export const useForestTrend = (d: DistrictFilter) => useQuery({ queryKey: ["trend", d], queryFn: () => api.forestTrend(d) });
export const useFireByYear = () => useQuery({ queryKey: ["fireYear"], queryFn: api.fireByYear });
export const useFireByQuarter = () => useQuery({ queryKey: ["fireQuarter"], queryFn: api.fireByQuarter });
export const useBurn2022 = () => useQuery({ queryKey: ["burn2022"], queryFn: api.burn2022 });
export const useLandCover = () => useQuery({ queryKey: ["landcover"], queryFn: api.landCover });
export const useDistrictLayers = () => useQuery({ queryKey: ["districtLayers"], queryFn: api.districtLayers, staleTime: Infinity });
export const useSquareLayers = (cell?: string) =>
  useQuery({ queryKey: ["layers", cell], queryFn: () => api.squareLayers(cell!), enabled: !!cell, retry: false });
export const useDatasetStats = () => useQuery({ queryKey: ["datasetStats"], queryFn: api.datasetStats });
export const useModels = () => useQuery({ queryKey: ["models"], queryFn: api.models });
export const useAlerts = () => useQuery({ queryKey: ["alerts"], queryFn: api.alerts });
export const useReports = () => useQuery({ queryKey: ["reports"], queryFn: api.reports });

/** Start an analysis of a chosen area. */
export const useStartAnalysis = () => useMutation({ mutationFn: (b: AnalysisRequest) => api.startAnalysis(b) });
/** Upload a Sentinel-2 image for a new area. */
export const useUpload = () => useMutation({ mutationFn: (f: File) => api.upload(f) });
/** Asks for the job every second until it is finished. */
export const useAnalysisJob = (id?: string) => useQuery({
  queryKey: ["analysis", id], queryFn: () => api.analysisJob(id!), enabled: !!id, staleTime: 0,
  refetchInterval: (q) => (q.state.data && q.state.data.status !== "running" ? false : 1000),
});
