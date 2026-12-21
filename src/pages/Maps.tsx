// Maps: one area (5 × 5 km) with one switch – forest, land cover, change 2019 → 2025, satellite photo, radar, long-term forest.
// (Version 4: replaces the separate Forest map, Land cover and Forest change pages.)
import { useEffect, useState } from "react";
import { ImageOverlay } from "react-leaflet";
import L from "leaflet";
import { useSquare, useSquareLayers, useTimeseries } from "../api/hooks";
import { Button, Choice, Legend, Loading, Note } from "../components/ui";
import { BarList, Lines } from "../components/charts";
import MapView from "../components/MapView";
import SquarePicker, { useSelectedCell } from "../components/SquarePicker";
import { PERIODS, useFilters } from "../state/filters";
import { GREEN, LC_CLASSES, fmt, seasonLabel } from "../lib/colors";

type View = "forest" | "landcover" | "change" | "photo" | "radar" | "stable";
const VIEWS: { value: View; label: string }[] = [
  { value: "forest", label: "Forest" }, { value: "landcover", label: "Land cover" }, { value: "change", label: "Change 2019 → 2025" },
  { value: "photo", label: "Satellite photo" }, { value: "radar", label: "Radar" }, { value: "stable", label: "Long-term forest" },
];
const EXPLAIN: Record<View, string> = {
  forest: "Green = forest (trees cover at least half of the ground), beige = no forest, for the season you choose.",
  landcover: "What covers each 10 × 10 m patch in summer 2025: trees, grass, shrubs, crops, buildings, bare ground, snow or water.",
  change: "Summer 2019 compared with summer 2025 – our main comparison. Red = forest lost, dark green = forest gained (low confidence).",
  photo: "The real colour photo taken by the Sentinel-2 satellite.",
  radar: "Radar image from Sentinel-1. Radar sees through clouds; bright areas are rough surfaces such as tree tops and steep slopes.",
  stable: "Land that was forest in most summers from 2019 to 2026. Short-term changes are ignored.",
};
const SQ_KM2 = 26.2144;
const CH = { stableForest: [143, 190, 155], lost: [200, 50, 30], gained: [30, 110, 55], stableNon: [240, 236, 222] } as const;
interface ChangeResult { url: string; lostKm2: number; gainedKm2: number }

/** Compares two forest / no-forest pictures pixel by pixel and draws the change map. */
async function computeChange(urlA: string, urlB: string): Promise<ChangeResult> {
  const load = (u: string) => new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = u; });
  const [a, b] = await Promise.all([load(urlA), load(urlB)]);
  const c = document.createElement("canvas"); c.width = a.width; c.height = a.height;
  const g = c.getContext("2d")!;
  g.drawImage(a, 0, 0); const A = g.getImageData(0, 0, c.width, c.height).data;
  g.clearRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height);
  const B = g.getImageData(0, 0, c.width, c.height).data;
  const out = g.createImageData(c.width, c.height);
  let lost = 0, gained = 0, inside = 0;
  for (let i = 0; i < A.length; i += 4) {
    if (A[i + 3] > 0 || B[i + 3] > 0) inside++;
    if (A[i + 3] === 0 || B[i + 3] === 0) continue;                    // unknown in either year
    const fa = A[i + 1] < 150, fb = B[i + 1] < 150;                     // forest pixels are dark green
    if (fa && !fb) lost++; else if (!fa && fb) gained++;
    out.data.set([...(fa && fb ? CH.stableForest : fa ? CH.lost : fb ? CH.gained : CH.stableNon), 255], i);
  }
  g.putImageData(out, 0, 0);
  const k = SQ_KM2 / Math.max(inside, 1);
  return { url: c.toDataURL(), lostKm2: lost * k, gainedKm2: gained * k };
}

export default function Maps() {
  const { district, period, setPeriod } = useFilters();
  const [cell, setCell] = useSelectedCell();
  const [view, setView] = useState<View>("forest");
  const [playing, setPlaying] = useState(false);
  const [change, setChange] = useState<ChangeResult | null>(null);
  const square = useSquare(cell);
  const layers = useSquareLayers(cell);
  const ts = useTimeseries(cell);
  const L_ = layers.data;
  const idx = PERIODS.indexOf(period);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setPeriod(PERIODS[(PERIODS.indexOf(period) + 1) % PERIODS.length]), 1000);
    return () => clearInterval(t);
  }, [playing, period, setPeriod]);

  useEffect(() => {
    setChange(null);
    if (!L_ || view !== "change") return;
    let alive = true;
    const a = L_.periods["2019_Q3"]?.mask, b = L_.periods["2025_Q3"]?.mask;
    if (!a || !b) return;
    computeChange(a, b).then((r) => alive && setChange(r)).catch(() => { if (alive) setChange(null); });
    return () => { alive = false; };
  }, [L_, view]);

  const p = L_?.periods[period];
  const photo = p?.s2 ?? L_?.periods[`${period.slice(0, 4)}_Q3`]?.s2;
  const summerPhoto = L_?.periods["2025_Q3"]?.s2;
  const overlay = !L_ ? null : { forest: p?.mask, landcover: L_.periods["2025_Q3"]?.lc, change: change?.url, photo, radar: L_.periods["2025_Q3"]?.s1, stable: L_.stable }[view];
  const underlay = view === "forest" ? photo : view === "landcover" ? summerPhoto : null;
  const usesSeason = view === "forest" || view === "photo";
  const now = ts.data?.find((t) => t.period === period);
  const clear = now && now.unknownPct <= 10;                                   // R4.7: 90 % of the area must be known
  const focus = L_ ? L.latLngBounds(L_.bounds) : square.data ? L.latLng(square.data.center).toBounds(9000) : undefined;
  const sq = square.data;
  const summers = ts.data?.filter((t) => t.period.endsWith("Q3")).map((t) => ({ year: t.period.slice(0, 4), forest: t.unknownPct <= 10 ? t.forestPct : null }));
  const shares = L_ ? Object.entries(L_.landCover2025Q3).map(([k, v]) => ({ ...LC_CLASSES[+k], value: v })).sort((a, b) => b.value - a.value) : [];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div><h2 className="text-xl font-semibold">Explore map layers</h2><p className="text-sm text-ink2">★ Areas with detailed imagery · reference data</p></div>
        <SquarePicker value={cell} onChange={setCell} />
      </div>

      <div className="grid lg:grid-cols-[1fr_340px] gap-8">
        <div>
          <div className="mb-4"><Choice label="Show" value={view} options={VIEWS} onChange={(v) => { setView(v); setPlaying(false); }} /></div>
          <div className="relative">
            <MapView district={sq?.district ?? district} focus={focus} selected={cell} onSelect={setCell} stableOpacity={0.45} showStable={view !== "change"} className="h-[min(620px,70vh)] min-h-[400px]">
              {L_ && underlay && <ImageOverlay url={underlay} bounds={L_.bounds} />}
              {L_ && overlay && <ImageOverlay key={overlay.length + view} url={overlay} bounds={L_.bounds} opacity={view === "forest" ? 0.75 : 1} />}
            </MapView>
            {layers.isError && (
              <div className="absolute left-4 bottom-10 z-[500] max-w-[380px] bg-white rounded-md border border-line p-3 text-[14px] text-ink2">
                Detailed maps for area <b>{cell}</b> are not in the demo version. Choose an area marked ★ in the list.
              </div>
            )}
          </div>
          <p className="text-ink2 text-[15px] mt-3">{EXPLAIN[view]}</p>

          {usesSeason ? (
            <div className="flex items-center gap-4 mt-5 border border-line rounded-lg px-4 py-3">
              <Button onClick={() => setPlaying(!playing)} className="w-[92px]">{playing ? "Pause" : "Play"}</Button>
              <span className="text-ink3 text-[14px]">2019</span>
              <input type="range" min={0} max={PERIODS.length - 1} value={idx} onChange={(e) => setPeriod(PERIODS[+e.target.value])} className="flex-1 accent-brand" aria-label="Season" />
              <span className="text-ink3 text-[14px]">2026</span>
              <b className="w-[120px] text-right">{seasonLabel(period)}</b>
            </div>
          ) : view === "change" && change ? (
            <div className="mt-5 border border-line rounded-lg px-5 py-4 bg-soft text-[17px]">
              From summer 2019 to summer 2025 area <b>{cell}</b> lost <b className="text-fire">{fmt(change.lostKm2, 2)} km²</b> of forest
              and gained <b className="text-brand">{fmt(change.gainedKm2, 2)} km²</b> (gain: low confidence).
            </div>
          ) : null}
        </div>

        <aside className="flex flex-col gap-6">
          <div className="border border-line rounded-lg p-5">
            <h2 className="font-semibold text-[18px]">About this area</h2>
            {sq ? (
              <dl className="mt-3 text-[15px] grid grid-cols-[1fr_auto] gap-y-2.5">
                <dt className="text-ink2">Area</dt><dd className="font-medium">{sq.cell}</dd>
                <dt className="text-ink2">District</dt><dd className="font-medium">{sq.district}</dd>
                <dt className="text-ink2">Height above sea</dt><dd className="font-medium">{fmt(sq.elevationM)} m</dd>
                <dt className="text-ink2">Forest in {seasonLabel(period)}</dt>
                <dd className="font-semibold text-brand">{!now ? "—" : clear ? `${now.forestPct} %` : <span className="text-ink3 font-normal">not clear (clouds / snow)</span>}</dd>
                <dt className="text-ink2">Long-term forest</dt><dd className="font-medium">{sq.stableForestPct} %</dd>
                <dt className="text-ink2">Fire detections 2019–2025</dt><dd className="font-medium">{sq.fireDays}{sq.fireRank <= 10 && <span className="text-fire"> (rank {sq.fireRank} of 422)</span>}</dd>
              </dl>
            ) : <Loading />}
          </div>

          {(view === "forest" || view === "stable") && <Legend items={[{ label: "Forest", color: GREEN }, { label: "No forest", color: "#e8e2cc" }, { label: "Unknown", color: "#cfcfcf" }]} />}
          {view === "change" && <Legend items={[{ label: "Forest lost", color: "rgb(200,50,30)" }, { label: "Forest gained", color: "rgb(30,110,55)" }, { label: "Forest in both", color: "rgb(143,190,155)" }, { label: "No forest in both", color: "rgb(240,236,222)" }]} />}

          {view === "landcover" ? (
            <div>
              <h2 className="font-semibold text-[18px] mb-3">What covers area {cell}?</h2>
              {L_ ? <BarList rows={shares.map((c) => ({ label: c.name, value: c.value, color: c.color, extra: `${(c.value * SQ_KM2 / 100).toFixed(1)} km²` }))} />
                : layers.isLoading ? <Loading /> : <Note>No land-cover map for this area in the demo version.</Note>}
            </div>
          ) : (
            <div>
              <h2 className="font-semibold text-[18px] mb-1">Forest in this area, each summer</h2>
              {summers ? <Lines data={summers} x="year" unit="%" yMax={100} height={220} series={[{ key: "forest", name: "Forest", color: GREEN }]} /> : <Loading />}
              <Note>We compare summers, because snow and bare branches lower winter values. A gap means the summer was not clear enough.</Note>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
