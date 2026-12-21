/**
 * THE API CONTRACT
 * ----------------
 * Every piece of data the website shows has a type here. The fake API (src/mocks) and the
 * real backend (FastAPI, later) must return exactly these shapes. If the backend changes a
 * field, change it here first: TypeScript will then show every page that needs updating.
 */

export type District = "Abbottabad" | "Mansehra" | "Swat";
export type DistrictFilter = District | "All";
export type Split = "train" | "val" | "test";
/** A quarter, written like "2025_Q3". 31 quarters: 2019_Q1 ... 2026_Q3. */
export type Period = string;
/** [[south, west], [north, east]] in degrees, for placing an image on the map. */
export type LatLngBounds = [[number, number], [number, number]];

/** GET /api/summary?district=&period= */
export interface Summary {
  district: DistrictFilter;
  period: Period;
  squares: number;
  areaKm2: number;
  images: number;
  forestPct: number | null;          // forest share in the chosen period
  forestPctChangeVs2019Q3: number | null;
  fireDetections: number;            // FIRMS fire-pixel-days 2019 – 2026 Q3
  burned2022Km2: number;             // dNBR, fire-affected squares
  fireAffectedSquares2022: number;
  forestSource: "dynamic_world" | "model";   // tells the page whether model results exist yet
}

/** GET /api/squares?district=   and   GET /api/squares/:cell */
export interface Square {
  cell: string;                      // e.g. "Z2_G050"
  district: District;
  split: Split;
  elevationM: number;
  stableForestPct: number;
  fireDays: number;                  // FIRMS fire-pixel-days 2019 – 2025
  modisBurnedKm2: number;            // MODIS burned area 2019 – 2025
  quartersWithFire: number;
  fireRank: number;                  // 1 = most fire detections
  dnbrBurned2022Km2: number | null;  // only for fire-affected squares
  center: [number, number];          // [lat, lon]
  hasDetailLayers: boolean;          // true if map images exist for this square
}

/** GET /api/squares/geo  (GeoJSON outline of every square) */
export interface SquaresGeo {
  type: "FeatureCollection";
  features: { type: "Feature"; properties: { cell: string }; geometry: { type: "Polygon"; coordinates: number[][][] } }[];
}

/** GET /api/squares/:cell/timeseries */
export interface QuarterStat {
  period: Period;
  forestPct: number | null;
  unknownPct: number;
  cloudGapPct: number;
  usableOptical: boolean;
}

/** GET /api/forest/trend?district= */
export interface TrendPoint { period: Period; forestPct: number | null }

/** GET /api/fire/by-year */
export interface FireYear { year: number; Abbottabad: number; Mansehra: number; Swat: number; All: number }
/** GET /api/fire/by-quarter */
export interface FireQuarter { quarter: "Q1" | "Q2" | "Q3" | "Q4"; firms_fire_pixel_days: number; mcd64_burned_km2: number }
/** GET /api/fire/burn-2022 */
export interface BurnDistrict {
  district: District | "All";
  fire_affected_squares: number;
  firms_fire_pixel_days: number;
  modis_km2: number;
  dnbr_burned_km2: number;
  moderate_low_km2: number;
  moderate_high_km2: number;
  high_km2: number;
}

/** GET /api/landcover?period=2025_Q3 -> share (%) of each class per district. Class ids 0-8 (see LC_CLASSES). */
export type LandCoverShares = Record<District, Record<string, number>>;

/** GET /api/layers/districts */
export type DistrictLayers = Record<District, { url: string; bounds: LatLngBounds }>;

/** GET /api/layers/:cell  (404 if the square has no map images yet) */
export interface SquareLayers {
  bounds: LatLngBounds;
  periods: Record<Period, { mask: string; s2?: string; lc?: string; s1?: string }>;
  stable: string;
  burnSeverity2022: string;
  burnBefore: string;
  burnAfter: string;
  landCover2025Q3: Record<string, number>;
  severityKm2: { notVegetation: number; unburned: number; low: number; moderateLow: number; moderateHigh: number; high: number };
}

/** GET /api/dataset/stats */
export interface DatasetStats {
  parts: { split: Split; squares: number; images: number; usableOptical: number; usableRadar: number }[];
  tiles: { train: number; val: number; gaptest: number };
  referencePoints: { development: number; finalTest: number };
}

/** GET /api/models */
export interface ModelResult {
  name: string;
  input: string;
  stage: number | null;
  accuracy: number | null;   // 0-100
  f1Forest: number | null;
  status: "reference" | "planned" | "training" | "done";
  note?: string;
}

/** GET /api/alerts */
export interface Alert { id: string; kind: "fire" | "burn" | "change" | "data"; level: "high" | "medium" | "info"; title: string; detail: string; cell?: string }

/** GET /api/reports */
export interface ReportFile { id: string; title: string; description: string; format: "PDF" | "GeoTIFF" | "CSV" | "Online"; size: string; date: string; kind: "report" | "map" | "table" }
/* ---------------- Analyse an area (version 5) ----------------
 * The user chooses an area anywhere in northern Pakistan (search a place, type coordinates, draw a box, click one of our
 * areas, or upload a Sentinel-2 image), two summers and what to analyse.
 *  - Inside our study area (Abbottabad, Mansehra, Swat): the backend reads the STORED forest maps of our model (Stage 10)
 *    for the 422 areas, compares them and adds fire data.  Trust label "tested".
 *  - Elsewhere in northern Pakistan (new area): the backend downloads the summer Sentinel-2 images with Google Earth Engine
 *    (or uses the uploaded image), prepares them exactly like our training data (Stage 3) and runs the trained model.
 *    Trust label "tested_nearby" (inside our outside-test area, roadmap W4) or "not_tested".
 *  - Outside northern Pakistan: not analysed.
 * An uploaded image is sent first with POST /api/uploads (multipart, GeoTIFF, 6 bands B2 B3 B4 B8 B11 B12); its id goes in uploadId.
 * The answer is a "job": POST starts it, GET is asked every second until it is done. */

/** [west, south, east, north] in degrees */
export type BBox = [number, number, number, number];
export type AnalysisTask = "forest" | "landcover" | "change" | "fire";

/** POST /api/analysis  (from / to are summers, "YYYY_Q3" – protocol R2.5: compare the same season only) */
export interface AnalysisRequest { name: string; bbox: BBox; from: Period; to: Period; tasks: AnalysisTask[]; uploadId?: string; uploadName?: string }

export interface AnalysisJob {
  id: string;
  status: "running" | "done" | "failed";
  steps: string[];          // what the system does, in order
  stepsDone: number;        // how many steps are finished
  request: AnalysisRequest;
  result?: AnalysisResult;
}

export interface AnalysisResult {
  areaKm2: number;
  coveragePct: number;                     // share of the chosen box covered by our 422 areas (0 = not in the study area)
  scope: "study" | "new" | "unsupported";  // study area / new area in northern Pakistan / outside northern Pakistan
  trust: "tested" | "tested_nearby" | "not_tested" | null;   // how far the result can be trusted (protocol R13, roadmap W4)
  source: "dynamic_world" | "model";       // which forest map the numbers come from
  forest?: { fromPct: number; toPct: number; changePts: number; netChangeKm2: number };
  history?: { year: number; forestPct: number | null }[];      // forest % each summer; null = not enough clear data (R4.7)
  landCover?: { classId: number; pct: number }[] | null;      // null = not available for this area yet
  fire?: { detections: number; burned2022Km2: number; modisKm2: number };   // detections = FIRMS fire-pixel-days 2019–2025 (R11.1)
  /** areas that lost forest and had fire detections: "fire-associated loss" (F8, R11.7 / R11.8) */
  fireAssociated?: { lossAreas: number; withFire: number };
  squares?: { cell: string; overlapPct: number; fromPct: number | null; toPct: number | null }[];
  notes: string[];
}
