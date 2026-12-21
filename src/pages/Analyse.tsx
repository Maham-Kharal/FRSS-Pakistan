// Analyse an area: the user chooses an area anywhere in northern Pakistan (search a place, type coordinates, draw a box,
// click one of our areas, or upload a Sentinel-2 image), two summers and what to analyse.
// Study area: the backend reads our stored forest maps. New area: it downloads (or takes the uploaded) images, prepares them
// like our training data and runs the model. Every result carries a trust label (Tested / Tested nearby / Not tested).
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Rectangle, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { useAnalysisJob, useSquaresGeo, useStartAnalysis, useUpload } from "../api/hooks";
import type { AnalysisJob, AnalysisResult, AnalysisTask, BBox } from "../api/types";
import { Button, Legend, Note, Select, Table } from "../components/ui";
import { BarList, Lines } from "../components/charts";
import MapView from "../components/MapView";
import { FIRE, GREEN, LC_CLASSES, fmt } from "../lib/colors";
import { NORTH, boxAround, inNorth, searchPlaces, type Place } from "../lib/places";
import { readTiff, type TiffInfo } from "../lib/geotiff";

const MAX_KM2 = 2500;
const SUMMERS = Array.from({ length: 8 }, (_, i) => 2019 + i).map((y) => ({ value: `${y}_Q3`, label: `Summer ${y}` }));
const TASKS: { value: AnalysisTask; label: string }[] = [
  { value: "forest", label: "Forest cover" }, { value: "change", label: "Forest change" },
  { value: "landcover", label: "Land cover" }, { value: "fire", label: "Fires and burned land" },
];
const LOSS = "#c8321e", GAIN = "#1e6e37", SAME = "#cfd6d2";
const km2 = (b: BBox) => Math.abs(b[2] - b[0]) * 111.32 * Math.cos((((b[1] + b[3]) / 2) * Math.PI) / 180) * Math.abs(b[3] - b[1]) * 110.57;
const toBounds = (b: BBox) => L.latLngBounds([b[1], b[0]], [b[3], b[2]]);
const summer = (p: string) => `summer ${p.slice(0, 4)}`;
const overlaps = (a: BBox, b: BBox) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
type Scope = AnalysisResult["scope"];
const SCOPE_TEXT: Record<Scope, string> = {
  study: "Overlaps the study area. Current results use stored reference data in the demo.",
  new: "New area: model analysis is not available in the demo.",
  unsupported: "Outside northern Pakistan: cannot be analysed.",
};
const MAX_UPLOAD_MB = 1024;

/** How far a result can be trusted (protocol R13, roadmap W4). */
function TrustBadge({ trust }: { trust: AnalysisResult["trust"] }) {
  if (!trust) return null;
  const t = { tested: ["Tested", "bg-brand-soft text-brand-dark", "evaluated against reference observations in this area"],
    tested_nearby: ["Tested nearby", "bg-[#e6eef8] text-[#1d4f8a]", "evaluated in a similar nearby area"],
    not_tested: ["Not tested", "bg-[#fdf3dc] text-[#7a4f00]", "not checked here – treat as an estimate"] }[trust];
  return <span className={`inline-block rounded-full px-3 py-1 text-[14px] font-medium ${t[1]}`}>{t[0]} <span className="font-normal">· {t[2]}</span></span>;
}

/** Draw a box with two clicks: first corner, then the opposite corner. */
function DrawBox({ active, onDone }: { active: boolean; onDone: (b: BBox) => void }) {
  const [start, setStart] = useState<L.LatLng | null>(null);
  const [cur, setCur] = useState<L.LatLng | null>(null);
  const map = useMap();
  useMapEvents({
    click(e) {
      if (!active) return;
      if (!start) { setStart(e.latlng); setCur(e.latlng); return; }
      const b = L.latLngBounds(start, e.latlng);
      onDone([+b.getWest().toFixed(5), +b.getSouth().toFixed(5), +b.getEast().toFixed(5), +b.getNorth().toFixed(5)]);
      setStart(null); setCur(null);
    },
    mousemove(e) { if (active && start) setCur(e.latlng); },
  });
  useEffect(() => {
    map.getContainer().classList.toggle("drawing", active);
    if (!active) { setStart(null); setCur(null); }
  }, [active, map]);
  return start && cur ? <Rectangle bounds={L.latLngBounds(start, cur)} pathOptions={{ color: GREEN, weight: 2, dashArray: "6 4", fillOpacity: 0.08 }} /> : null;
}

export default function Analyse() {
  const navigate = useNavigate();
  const geo = useSquaresGeo().data;
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [bbox, setBbox] = useState<BBox | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [from, setFrom] = useState("2019_Q3");
  const [to, setTo] = useState("2025_Q3");
  const [tasks, setTasks] = useState<AnalysisTask[]>(["forest", "change", "landcover", "fire"]);
  const [jobId, setJobId] = useState<string>();
  const [file, setFile] = useState<File | null>(null);
  const [tiff, setTiff] = useState<TiffInfo | null>(null);
  const [fileError, setFileError] = useState("");
  const [wide, setWide] = useState(false);          // map shows all of northern Pakistan
  const start = useStartAnalysis();
  const upload = useUpload();
  const job = useAnalysisJob(jobId).data;

  const hits = searchPlaces(query);
  const size = bbox ? km2(bbox) : 0;
  const studyBoxes = useMemo(() => geo?.features.map((f) => {
    const xs = f.geometry.coordinates[0].map((c) => c[0]), ys = f.geometry.coordinates[0].map((c) => c[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as BBox;
  }) ?? [], [geo]);
  const scope: Scope | null = !bbox ? null : studyBoxes.some((b) => overlaps(b, bbox)) ? "study"
    : inNorth((bbox[1] + bbox[3]) / 2, (bbox[0] + bbox[2]) / 2) ? "new" : "unsupported";
  const badFile = !!file && (!!fileError || (tiff !== null && tiff.bands !== 6));
  const ready = tasks.length > 0 && !!bbox && size >= 1 && size <= MAX_KM2 && from < to && scope !== "unsupported" && !badFile && (!file || tiff !== null);

  const pick = (b: BBox, n: string) => { setBbox(b); setName(n); setJobId(undefined); setWide(false); };
  const pickPlace = (p: Place) => { pick(boxAround(p.lat, p.lon, 10), p.region === "typed coordinates" || p.region.startsWith("outside") ? p.name : `${p.name} (${p.region})`); setQuery(""); };
  const clearFile = () => { setFile(null); setTiff(null); setFileError(""); setJobId(undefined); };
  const pickFile = async (f: File | undefined) => {
    clearFile(); if (!f) return;
    setFile(f);
    if (!/\.tiff?$/i.test(f.name)) { setFileError("Please choose a GeoTIFF file (.tif or .tiff)."); return; }
    if (f.size > MAX_UPLOAD_MB * 1024 * 1024) { setFileError(`The file is larger than ${MAX_UPLOAD_MB / 1024} GB. Please cut it to a smaller area.`); return; }
    try {
      const info = await readTiff(f); setTiff(info);
      if (info.bbox) pick(info.bbox, `Your image: ${f.name}`);
    } catch (e) { setFileError(e instanceof Error ? e.message : "Could not read this file."); }
  };
  const pickSquare = (cell: string) => {
    const f = geo?.features.find((x) => x.properties.cell === cell); if (!f) return;
    const xs = f.geometry.coordinates[0].map((c) => c[0]), ys = f.geometry.coordinates[0].map((c) => c[1]);
    pick([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], `Area ${cell}`);
  };
  const run = async () => {
    if (!bbox) return;
    let up;
    try { up = file && scope === "new" ? await upload.mutateAsync(file) : undefined; } catch { return; }
    start.mutate({ name: name || "My area", bbox, from, to, tasks, uploadId: up?.id, uploadName: up ? file!.name : undefined },
      { onSuccess: (j: AnalysisJob) => setJobId(j.id) });
  };

  const result = job?.status === "done" ? job.result : undefined;
  const changeOf = useMemo(() => new Map(result?.squares?.map((s) => [s.cell, s.fromPct !== null && s.toPct !== null ? s.toPct - s.fromPct : null])), [result]);
  const showChange = !!result?.squares && job?.request.tasks.includes("change");
  const squareColor = showChange ? (s: { cell: string }) => {
    const c = changeOf.get(s.cell); if (c === undefined || c === null) return null;
    return c <= -2 ? LOSS : c >= 2 ? GAIN : SAME;
  } : undefined;

  return (
    <div>
      <div className="grid lg:grid-cols-[350px_minmax(0,1fr)] gap-6">
        <div className="analysis-control-panel flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <h2 className="analysis-control-title">1. Choose an area</h2>
            <label className="flex flex-col gap-1 text-[14px]">
              <span className="text-ink2">Place name or coordinates</span>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. Naran, Skardu, Neelum, or 35.30, 75.63"
                className="border border-line rounded-md px-3 py-2 text-[15px] focus:outline-2 focus:outline-brand" />
            </label>
            {hits.length > 0 && (
              <div className="border border-line rounded-md divide-y divide-line -mt-1">
                {hits.map((p) => (
                  <button key={p.name} onClick={() => pickPlace(p)} className="w-full text-left px-3 py-2 hover:bg-soft cursor-pointer text-[15px] flex justify-between gap-2">
                    <span>{p.name} <span className="text-ink3 text-[13px]">· {p.region}</span></span>
                    <span className={`text-[12px] shrink-0 ${p.study ? "text-brand" : "text-ink3"}`}>{p.study ? "study area" : "new area"}</span>
                  </button>
                ))}
              </div>
            )}
            {query.trim().length >= 2 && hits.length === 0 && (
              <p className="text-[14px] text-ink2 -mt-1">No place found. Try another name, type coordinates (latitude, longitude) or draw a box on the map.</p>
            )}

            <div className="text-[14px] text-ink2 mt-1">Map selection</div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setDrawing(!drawing)} primary={drawing}>{drawing ? "Click two corners on the map…" : "Draw a box on the map"}</Button>
              <Button onClick={() => setWide(!wide)}>{wide ? "Back to our districts" : "Show all of northern Pakistan"}</Button>
            </div>
            <Note>Click a study area or draw a box (maximum {fmt(MAX_KM2)} km²).</Note>

            <details className="border-t border-line pt-2"><summary className="cursor-pointer text-sm font-medium">Upload satellite image (advanced)</summary><div className="mt-2">
            <label className="border border-dashed border-line rounded-md px-3 py-3 text-[14px] cursor-pointer hover:bg-soft flex flex-col gap-0.5">
              <span className="font-medium text-brand">{file ? file.name : "Choose a GeoTIFF file…"}</span>
              <span className="text-ink3 text-[13px]">Sentinel-2, summer (July – September), 6 bands: B2, B3, B4, B8, B11, B12</span>
              <input type="file" accept=".tif,.tiff,image/tiff" className="sr-only" onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {file && (
              <div className={`rounded-md px-4 py-3 text-[14px] ${badFile ? "bg-[#fdece6] text-[#9b2c0c]" : "bg-soft text-ink2"}`}>
                {fileError ? fileError : !tiff ? "Reading the file…" : <>
                  {fmt(tiff.width)} × {fmt(tiff.height)} pixels, {tiff.bands} band{tiff.bands === 1 ? "" : "s"}.{" "}
                  {tiff.bands !== 6 && <>We need exactly 6 bands (B2, B3, B4, B8, B11, B12). </>}
                  {tiff.bbox ? "Location found – the box is shown on the map." : "We could not find the location in this file: please draw a box on the map where the image is."}
                  {" "}It is used as the image of the “To” summer.</>}
                {" "}<button onClick={clearFile} className="underline cursor-pointer">Remove</button>
              </div>
            )}

            </div></details>

            {bbox && (
              <div className={`rounded-md px-4 py-3 text-[15px] ${size > MAX_KM2 || scope === "unsupported" ? "bg-[#fdece6] text-[#9b2c0c]" : scope === "new" ? "bg-[#fdf3dc]" : "bg-brand-soft"}`}>
                <b>{name || "Your box"}</b><br />
                {fmt(size, 0)} km² {size > MAX_KM2 && `– too large, please draw a smaller box`}
                {scope && <div className="text-[14px] mt-1">{SCOPE_TEXT[scope]}</div>}
              </div>
            )}
          </div>

          <div>
            <h2 className="analysis-control-title mb-2">2. Select dates</h2>
            <div className="grid grid-cols-2 gap-2">
              <Select label="From" value={from} options={SUMMERS} onChange={(v) => { setFrom(v); setJobId(undefined); }} />
              <Select label="To" value={to} options={SUMMERS} onChange={(v) => { setTo(v); setJobId(undefined); }} />
            </div>
            <Note>Compare the same season (July–September).</Note>
          </div>

          <div>
            <h2 className="analysis-control-title mb-2">3. Choose results</h2>
            <div className="flex flex-col gap-2 text-[15px]">
              {TASKS.map((t) => (
                <label key={t.value} className="flex items-center gap-2">
                  <input type="checkbox" className="accent-brand size-4" checked={tasks.includes(t.value)}
                    onChange={(e) => { setTasks(e.target.checked ? [...tasks, t.value] : tasks.filter((x) => x !== t.value)); setJobId(undefined); }} />{t.label}
                </label>
              ))}
            </div>
          </div>

          <Button primary disabled={!ready || start.isPending || upload.isPending || job?.status === "running"} onClick={run} className="py-2.5">
            {upload.isPending ? "Uploading your image…" : job?.status === "running" ? "Analysing…" : "Analyse"}
          </Button>
          {(start.isError || upload.isError) && <p className="text-[14px] text-fire">Could not start the analysis: {String((start.error ?? upload.error)?.message)}</p>}
        </div>

        <div>
          <MapView showStable stableOpacity={0.45} onSelect={drawing ? undefined : pickSquare}
            focus={wide ? toBounds(NORTH) : bbox ? toBounds(bbox).pad(0.6) : undefined} squareColor={squareColor} colorKey={job?.id ?? ""} className="h-[min(650px,70vh)] min-h-[420px]">
            <Rectangle bounds={toBounds(NORTH)} interactive={false} pathOptions={{ color: "#6b756f", weight: 1.5, dashArray: "8 6", fill: false }} />
            <DrawBox active={drawing} onDone={(b) => { pick(b, "Area drawn on the map"); setDrawing(false); }} />
            {bbox && <Rectangle bounds={toBounds(bbox)} pathOptions={{ color: "#1c2420", weight: 2.5, fillOpacity: 0 }} />}
          </MapView>
          <div className="mt-3">
            {showChange
              ? <Legend items={[{ label: "Forest lost (2 points or more)", color: LOSS }, { label: "Forest gained (low confidence)", color: GAIN }, { label: "Little change", color: SAME }]} />
              : <Legend items={[{ label: "Your area", color: "#ffffff" }, { label: "Forest (our districts)", color: GREEN }, { label: "Northern Pakistan (dashed boundary)", color: "#e7ebe8" }]} />}
          </div>
        </div>
      </div>

      {job && <Progress job={job} />}
      {from >= to && <p className="text-sm text-fire mt-3">Choose an end summer after the start summer.</p>}
      {result && job && <Result job={job} onOpen={(c) => navigate(`/analyse?view=layers&cell=${c}`)} />}
    </div>
  );
}

function Progress({ job }: { job: AnalysisJob }) {
  return (
    <section className="mt-10 border border-line rounded-lg p-5">
      <h2 className="text-[19px] font-semibold mb-3">{job.status === "failed" ? "Analysis failed" : job.status === "running" ? "Preparing results…" : "Request complete"} <span className="text-ink3 font-normal text-[15px]">· {job.request.name}</span></h2>
      {import.meta.env.VITE_USE_MOCK === "true" && <p className="text-sm text-ink2 mb-3">Research preview — these are the planned processing steps; no trained model is running.</p>}
      <ol className="flex flex-col gap-1.5 text-[15px]">
        {job.steps.map((s, i) => {
          const state = i < job.stepsDone ? "done" : i === job.stepsDone && job.status === "running" ? "working" : "waiting";
          return (
            <li key={s} className={state === "done" ? "text-ink" : state === "working" ? "text-brand font-medium" : "text-ink3"}>
              <span className="inline-block w-16 text-[13px]">{state}</span>{s}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Result({ job, onOpen }: { job: AnalysisJob; onOpen: (cell: string) => void }) {
  const r = job.result!; const q = job.request;
  if (r.scope !== "study") return (
    <section className="mt-8 border border-line rounded-lg p-5 bg-soft max-w-[900px]">
      <h2 className="font-semibold text-[19px] mb-2">{r.scope === "new" ? `New area: ${q.name}` : "Outside northern Pakistan"}</h2>
      {r.scope === "new" && <div className="mb-3"><TrustBadge trust={r.trust} /></div>}
      {r.scope === "new" && <p className="text-ink2 mb-2">Box size {fmt(r.areaKm2)} km². This place is not one of our three districts, so trained-model analysis is not available in this preview:</p>}
      <ul className="list-disc pl-5 space-y-1.5 text-ink2">{(import.meta.env.VITE_USE_MOCK === "true" && r.scope === "new" ? r.notes.slice(1) : r.notes).map((n) => <li key={n}>{n}</li>)}</ul>
    </section>
  );
  const fa = r.fireAssociated;
  return (
    <section className="mt-8">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-2"><h2 className="text-[24px] font-semibold">Result: {q.name}</h2><Button onClick={() => exportResult(job)}>Download CSV</Button></div>
      <p className="text-ink2 mb-3">Box size {fmt(r.areaKm2)} km²{r.coveragePct < 95 && <>; {r.coveragePct} % of it lies in our study area</>}.</p>
      {r.source === "dynamic_world" && <p className="text-sm text-ink2 mb-2">Estimates are aggregated from overlapping study squares, not exact pixel-level measurements of your drawn boundary. Fire totals are historical, not filtered by the two selected years.</p>}
      <div className="mb-6">{r.source === "dynamic_world" ? <span className="text-sm text-ink2">Dynamic World reference results · final model evaluation pending</span> : <TrustBadge trust={r.trust} />}</div>

      <div className="border border-line rounded-lg p-6 bg-soft mb-8 text-[18px] space-y-2">
        {r.forest && <p>In {summer(q.to)} forest covered <b>{fmt(r.forest.toPct, 1)} %</b> of the area. In {summer(q.from)} it was <b>{fmt(r.forest.fromPct, 1)} %</b>:
          a change of <b className={r.forest.changePts >= 0 ? "text-brand" : "text-fire"}>{r.forest.changePts >= 0 ? "+" : ""}{fmt(r.forest.changePts, 1)} points</b>
          {" "}(about {r.forest.netChangeKm2 >= 0 ? "+" : ""}{fmt(r.forest.netChangeKm2, 1)} km² of forest).</p>}
        {r.fire && <p>Satellites recorded <b>{fmt(r.fire.detections)} fire detections</b> here from 2019 to 2025, and the 2022 burned-area upper estimate is <b>{fmt(r.fire.burned2022Km2, 1)} km²</b>.</p>}
        {fa && fa.lossAreas > 0 && <p><b>{fa.withFire} of {fa.lossAreas}</b> areas that lost forest also had fire detections: this is called <b>fire-associated loss</b> (historical detections in the same study squares; this does not establish timing or causation).</p>}
        {fa && fa.lossAreas === 0 && <p>None of our areas in this box lost 2 points of forest or more.</p>}
      </div>

      <div className="grid lg:grid-cols-2 gap-8 mb-8">
        {r.history && (
          <div>
            <h3 className="font-semibold text-[17px] mb-1">Forest each summer</h3>
            <p className="text-ink2 text-[15px] mb-2">Forest % of your area from 2019 to 2026. A gap means too much cloud or snow that summer.</p>
            <Lines data={r.history.map((h) => ({ year: String(h.year), forest: h.forestPct }))} x="year" unit="%" yMax={100} height={240}
              series={[{ key: "forest", name: "Forest", color: GREEN }]} />
          </div>
        )}
        {r.landCover !== undefined && (
          <div>
            <h3 className="font-semibold text-[17px] mb-1">What covers the land (summer 2025)</h3>
            {r.landCover ? <><p className="text-ink2 text-[15px] mb-3">Share of each land-cover type.</p>
              <BarList rows={r.landCover.map((c) => ({ label: LC_CLASSES[c.classId].name, value: c.pct, color: LC_CLASSES[c.classId].color }))} /></>
              : <p className="text-ink2 text-[15px]">Detailed land-cover maps are available for six sample areas in Map layers (marked ★).</p>}
          </div>
        )}
      </div>

      {r.fire && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {([["Fire detections 2019–2025", fmt(r.fire.detections), "", true], ["Burned in 2022 (our estimate)", fmt(r.fire.burned2022Km2, 1), "km²", false], ["Burned 2019–2025 (NASA MODIS)", fmt(r.fire.modisKm2, 1), "km²", false]] as const).map(([l, v, u, f]) => (
            <div key={l} className="border border-line rounded-lg px-5 py-4"><div className="text-ink2 text-[14px]">{l}</div>
              <div className="text-[28px] font-semibold tabular" style={{ color: f ? FIRE : undefined }}>{v}<span className="text-[15px] text-ink2 font-normal ml-1">{u}</span></div></div>
          ))}
        </div>
      )}

      {r.squares && q.tasks.includes("change") && (
        <div className="mb-8">
          <h3 className="font-semibold text-[17px] mb-1">Our 5 × 5 km areas inside your box</h3>
          <p className="text-ink2 text-[15px] mb-3">Red = decline, green = gain (low confidence), grey = little change.</p>
          <Table head={["Area", "Inside your box", `Forest ${summer(q.from)}`, `Forest ${summer(q.to)}`, "Change", ""]} align={["left", "right", "right", "right", "right", "right"]}
            rows={r.squares.slice(0, 12).map((s) => {
              const c = s.fromPct !== null && s.toPct !== null ? s.toPct - s.fromPct : null;
              return [<b>{s.cell}</b>, `${s.overlapPct} %`, s.fromPct === null ? "not clear" : `${s.fromPct} %`, s.toPct === null ? "not clear" : `${s.toPct} %`,
                c === null ? "—" : <span className={c >= 0 ? "text-brand" : "text-fire"}>{c >= 0 ? "+" : ""}{c.toFixed(1)} points</span>,
                <button className="text-brand font-medium cursor-pointer hover:underline" onClick={() => onOpen(s.cell)}>View →</button>];
            })} />
          {r.squares.length > 12 && <Note>Showing 12 of {r.squares.length} areas.</Note>}
        </div>
      )}
      <ul className="list-disc pl-5 space-y-1 text-ink3 text-[14px] max-w-[900px]">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
    </section>
  );
}

function exportResult(job: AnalysisJob) {
  const r = job.result;
  if (!r) return;
  const rows: (string | number)[][] = [["Field", "Value"], ["Area", job.request.name], ["Start", job.request.from], ["End", job.request.to], ["Source", r.source], ["Area km²", r.areaKm2], ["Coverage %", r.coveragePct]];
  if (r.forest) rows.push(["Forest start %", r.forest.fromPct], ["Forest end %", r.forest.toPct], ["Change percentage points", r.forest.changePts], ["Estimated net change km²", r.forest.netChangeKm2]);
  if (r.fire) rows.push(["Historical fire detections", r.fire.detections], ["Burned area 2022 upper estimate km²", r.fire.burned2022Km2], ["MODIS burned area km²", r.fire.modisKm2]);
  if (r.landCover) r.landCover.forEach(c => rows.push(["Land cover summer 2025: " + LC_CLASSES[c.classId].name + " %", c.pct]));
  if (r.history) r.history.forEach(h => rows.push(["Forest summer " + h.year + " %", h.forestPct ?? "Not clear"]));
  r.notes.forEach(n => rows.push(["Note", n]));
  const csv = rows.map(row => row.map(v => '"' + (typeof v === 'string' && /^[=+@-]/.test(v) ? "'" + v : String(v)).replace(/"/g, '""') + '"').join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = "frss-analysis.csv"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
