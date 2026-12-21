/**
 * FAKE BACKEND FOR "ANALYSE AN AREA"
 * ----------------------------------
 * Study area (Abbottabad, Mansehra, Swat): the real backend reads the STORED forest maps of our model (Stage 10) for the
 * 422 areas inside the box, compares the two summers, reads land cover (Stage 9) and adds the fire data (Stage 4).
 * The demo does the same with our real data: Dynamic World forest % for every summer, FIRMS fire detections,
 * MODIS and dNBR burned area – weighted by how much of each area lies inside the box.
 *
 * New areas (the rest of northern Pakistan, roadmap W4): the real backend downloads summer Sentinel-2 images with Google
 * Earth Engine (or uses the uploaded image), prepares them exactly like Stage 3 and runs the trained model. Our model is
 * not trained yet, so the demo shows the steps and the trust label but NO numbers (we do not invent results, protocol R13).
 */
import { delay, http, HttpResponse } from "msw";
import type { AnalysisJob, AnalysisRequest, AnalysisResult, AnalysisTask, BBox, Period, QuarterStat, Square, SquareLayers, SquaresGeo } from "../api/types";

const STEPS = ["Find our 5 × 5 km areas inside your box", "Read the forest maps of both summers", "Compare the two summers",
  "Read the land-cover map", "Add fire data and summarise"];
const STEPS_NEW = ["Download clear summer Sentinel-2 images (Google Earth Engine)", "Prepare the images exactly like our training data",
  "Run our forest model on both summers", "Compare the two summers", "Add NASA fire detections and summarise"];
const STEPS_UPLOAD = ["Check your image (6 bands, location, cloud)", "Prepare the image exactly like our training data",
  "Run our forest model", "Compare with the second summer (downloaded)", "Add NASA fire detections and summarise"];
/** Northern Pakistan, where analysis is offered, and the planned outside test area (Battagram and Shangla, roadmap W4). */
const NORTH: BBox = [71.0, 33.5, 77.9, 37.1];
const OUTSIDE_TEST: BBox = [72.55, 34.55, 73.2, 35.05];
const STEP_MS = 600;
const MAX_KM2 = 2500;

interface Ctx { squares: Square[]; geo: SquaresGeo; timeseries: Record<string, QuarterStat[]>; detail: Record<string, SquareLayers> }
interface Stored { job: AnalysisJob; started: number }
const jobs = new Map<string, Stored>();

const km2 = (b: BBox) => {
  const [w, s, e, n] = b; const lat = ((s + n) / 2) * Math.PI / 180;
  return Math.abs(e - w) * 111.32 * Math.cos(lat) * Math.abs(n - s) * 110.57;
};
const overlap = (a: BBox, b: BBox): BBox | null => {
  const w = Math.max(a[0], b[0]), s = Math.max(a[1], b[1]), e = Math.min(a[2], b[2]), n = Math.min(a[3], b[3]);
  return w < e && s < n ? [w, s, e, n] : null;
};

function analyse(req: AnalysisRequest, ctx: Ctx): AnalysisResult {
  const area = km2(req.bbox);
  const boxes = new Map(ctx.geo.features.map((f) => {
    const xs = f.geometry.coordinates[0].map((c) => c[0]), ys = f.geometry.coordinates[0].map((c) => c[1]);
    return [f.properties.cell, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as BBox];
  }));
  const hits = ctx.squares.map((s) => {
    const sb = boxes.get(s.cell)!; const o = overlap(req.bbox, sb);
    return o ? { s, frac: km2(o) / km2(sb), km2: km2(o) } : null;
  }).filter((h): h is { s: Square; frac: number; km2: number } => !!h && h.frac > 0.01);
  const covered = hits.reduce((a, h) => a + h.km2, 0);
  const coveragePct = Math.min(100, Math.round((100 * covered) / area));
  const notes: string[] = [];

  if (!hits.length) {
    const cx = (req.bbox[0] + req.bbox[2]) / 2, cy = (req.bbox[1] + req.bbox[3]) / 2;
    const inside = (b: BBox) => cx >= b[0] && cx <= b[2] && cy >= b[1] && cy <= b[3];
    if (!inside(NORTH)) {
      notes.push("This place is outside northern Pakistan. Our model learned the mountain forests of the north, so it would not be reliable here.",
        "Please choose a place in north Khyber Pakhtunkhwa, Gilgit-Baltistan, Azad Kashmir or the Murree hills.");
      return { areaKm2: Math.round(area), coveragePct: 0, scope: "unsupported", trust: null, source: "model", notes };
    }
    notes.push(
      req.uploadName ? `Your image "${req.uploadName}" is used for ${req.to.slice(0, 4)}; the other summer is downloaded.` : "Summer images for both years are downloaded with Google Earth Engine.",
      "Demo: our forest model is not trained yet (Stage 10), so no numbers are shown for new areas. When the model is ready, this page shows the forest map, forest %, change and fires here, just like for our own districts.",
      inside(OUTSIDE_TEST)
        ? "This place is in our planned outside test area (Battagram and Shangla). After we check 100–150 points here, results will be marked \"Tested nearby\"."
        : "Results here will be marked \"Not tested\": the model was not checked with ground points in this place, so treat the numbers as an estimate.",
    );
    return { areaKm2: Math.round(area), coveragePct: 0, scope: "new", trust: "not_tested", source: "model", notes };
  }

  // R4.7: a forest % counts only if at least 90 % of the area is known
  const pct = (cell: string, p: Period) => {
    const t = ctx.timeseries[cell]?.find((x) => x.period === p);
    return t && t.forestPct !== null && t.unknownPct <= 10 ? t.forestPct : null;
  };
  const wavg = (get: (cell: string) => number | null) => {
    let sum = 0, wsum = 0;
    for (const h of hits) { const v = get(h.s.cell); if (v !== null) { sum += v * h.km2; wsum += h.km2; } }
    return wsum >= 0.5 * covered ? Math.round((sum / wsum) * 10) / 10 : null;
  };
  const has = (t: AnalysisTask) => req.tasks.includes(t);
  const r: AnalysisResult = { areaKm2: Math.round(area), coveragePct, scope: "study", trust: "tested", source: "dynamic_world", notes };

  const fromPct = wavg((c) => pct(c, req.from)), toPct = wavg((c) => pct(c, req.to));
  r.squares = [...hits].sort((a, b) => b.frac - a.frac).map((h) => ({ cell: h.s.cell, overlapPct: Math.round(h.frac * 100), fromPct: pct(h.s.cell, req.from), toPct: pct(h.s.cell, req.to) }));
  if ((has("forest") || has("change")) && fromPct !== null && toPct !== null) {
    r.forest = { fromPct, toPct, changePts: Math.round((toPct - fromPct) * 10) / 10, netChangeKm2: Math.round(((toPct - fromPct) / 100) * covered * 10) / 10 };
  } else if (has("forest") || has("change")) {
    notes.push("One of the two summers has too much cloud or snow here (less than 90 % clear), so no forest % is given (protocol R4.7).");
  }
  if (has("forest")) r.history = Array.from({ length: 8 }, (_, i) => 2019 + i).map((y) => ({ year: y, forestPct: wavg((c) => pct(c, `${y}_Q3`)) }));

  if (has("landcover")) {
    const detail = hits.filter((h) => ctx.detail[h.s.cell]);
    if (detail.length) {
      const sum: Record<number, number> = {}; const w = detail.reduce((a, h) => a + h.km2, 0);
      for (const h of detail) for (const [k, v] of Object.entries(ctx.detail[h.s.cell].landCover2025Q3)) sum[+k] = (sum[+k] ?? 0) + v * h.km2;
      r.landCover = Object.entries(sum).map(([k, v]) => ({ classId: +k, pct: Math.round((v / w) * 10) / 10 })).filter((x) => x.pct >= 0.1).sort((a, b) => b.pct - a.pct);
      notes.push(`Land cover (summer 2025) is shown for ${detail.map((h) => h.s.cell).join(", ")} only – the demo has land-cover maps for 6 areas.`);
    } else r.landCover = null;
  }
  if (has("fire")) {
    r.fire = {
      detections: Math.round(hits.reduce((a, h) => a + h.s.fireDays * h.frac, 0)),
      burned2022Km2: Math.round(hits.reduce((a, h) => a + (h.s.dnbrBurned2022Km2 ?? 0) * h.frac, 0) * 10) / 10,
      modisKm2: Math.round(hits.reduce((a, h) => a + h.s.modisBurnedKm2 * h.frac, 0) * 10) / 10,
    };
  }
  if (has("change") && has("fire")) {
    const lossAreas = hits.filter((h) => { const a = pct(h.s.cell, req.from), b = pct(h.s.cell, req.to); return a !== null && b !== null && b - a <= -2; });
    r.fireAssociated = { lossAreas: lossAreas.length, withFire: lossAreas.filter((h) => h.s.fireDays > 0).length };
  }
  notes.unshift("Demo: forest numbers are Dynamic World labels from our dataset. In the full system they come from our own trained model.");
  if (coveragePct < 95) notes.push(`Only ${coveragePct} % of your box lies in our study area; the numbers are for that part only. Analyse the rest as a new area.`);
  if (req.uploadName) notes.push(`Inside our study area the stored maps are used, so your image "${req.uploadName}" was not needed.`);
  if (req.to.startsWith("2026")) notes.push("Change up to summer 2026 is the latest result and is not yet confirmed (protocol R3.4).");
  return r;
}

export function analysisHandlers(ctx: Ctx) {
  return [
    http.post("/api/analysis", async ({ request }) => {
      await delay(300);
      const req = (await request.json()) as AnalysisRequest;
      if (km2(req.bbox) > MAX_KM2) return HttpResponse.json({ detail: `Area too large (max ${MAX_KM2} km²)` }, { status: 400 });
      const id = `job-${Date.now()}-${Math.round(Math.random() * 1e4)}`;
      const result = analyse(req, ctx);
      const steps = result.scope === "new" ? (req.uploadId ? STEPS_UPLOAD : STEPS_NEW) : result.scope === "unsupported" ? STEPS.slice(0, 1) : STEPS;
      const job: AnalysisJob = { id, status: "running", steps, stepsDone: 0, request: req };
      jobs.set(id, { job: { ...job, result }, started: Date.now() });
      return HttpResponse.json(job);
    }),
    // upload of a Sentinel-2 GeoTIFF: the real backend stores it and checks it again; the demo only gives back an id
    http.post("/api/uploads", async () => {
      await delay(400);
      return HttpResponse.json({ id: `upload-${Date.now()}` });
    }),
    http.get("/api/analysis/:id", async ({ params }) => {
      await delay(150);
      const st = jobs.get(params.id as string);
      if (!st) return HttpResponse.json({ detail: "Job not found" }, { status: 404 });
      const done = Math.min(st.job.steps.length, Math.floor((Date.now() - st.started) / STEP_MS));
      const finished = done >= st.job.steps.length;
      return HttpResponse.json({ ...st.job, stepsDone: done, status: finished ? "done" : "running", result: finished ? st.job.result : undefined });
    }),
  ];
}
