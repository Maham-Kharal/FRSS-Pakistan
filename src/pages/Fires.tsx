// Fires page: where and when fires happen (FIRMS + MODIS), then the 2022 burned-area section (from BurnedArea.tsx).
import { useNavigate } from "react-router-dom";
import { useFireByQuarter, useFireByYear, useSquares } from "../api/hooks";
import { DistrictPicker, Legend, Loading, Section, Stat, StatRow, Table, districtName } from "../components/ui";
import { Bars } from "../components/charts";
import MapView from "../components/MapView";
import { FIRE, MONTHS, fmt } from "../lib/colors";
import { useFilters } from "../state/filters";
import { BurnedArea2022 } from "./BurnedArea";

export default function Fires() {
  const { district } = useFilters();
  const navigate = useNavigate();
  const years = useFireByYear().data;
  const quarters = useFireByQuarter().data;
  const squares = useSquares(district).data;

  const key = district === "All" ? "All" : district;
  const total = years?.reduce((a, r) => a + r[key], 0);
  const full = years?.filter((r) => r.year <= 2025);
  const worst = full?.reduce((b, r) => (r[key] > b[key] ? r : b));
  const worstIdx = full && worst ? full.indexOf(worst) : undefined;
  const withFire = squares?.filter((s) => s.fireDays > 0).length;
  const top = [...(squares ?? [])].sort((a, b) => b.fireDays - a.fireDays).slice(0, 8);
  const qTotal = quarters?.reduce((a, r) => a + r.firms_fire_pixel_days, 0) ?? 1;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div><h2 className="text-xl font-semibold">Historical fire activity</h2><p className="text-sm text-ink2">FIRMS fire detections in {districtName(district)}; not live alerts or unique fire counts.</p></div>
        <DistrictPicker />
      </div>
      <StatRow>
        <Stat label="Fire detections, 2019 – 2026" value={fmt(total)} />
        <Stat label="Areas with fire detections" value={fmt(withFire)} unit={`of ${squares?.length ?? "…"}`} />
        <Stat label="Worst year" value={worst?.year ?? "…"} note={worst && `${fmt(worst[key])} detections`} />
        <Stat label="Main fire season" value="Apr – Jun" note={quarters && `${Math.round((100 * quarters[1].firms_fire_pixel_days) / qTotal)} % of all detections`} />
      </StatRow>

      <div className="grid lg:grid-cols-2 gap-8 mt-10 mb-12">
        <div>
          <h2 className="text-[21px] font-semibold mb-1">Where fires happen</h2>
          <p className="text-ink2 text-[15px] mb-3">Larger circles show more fire detections. Select an area to inspect its layers.</p>
          <MapView district={district} showFire stableOpacity={0.35} onSelect={(c) => navigate(`/analyse?view=layers&cell=${c}`)} className="h-[460px]" />
          <div className="mt-3"><Legend items={[{ label: "Fire detections since 2019 (bigger = more)", color: FIRE, round: true }]} /></div>
        </div>
        <div className="flex flex-col gap-8">
          <div>
            <h2 className="text-[21px] font-semibold mb-1">Fire detections each year</h2>
            <p className="text-ink2 text-[15px] mb-2">Annual totals, complete years only.</p>
            {full ? <Bars data={full.map((r) => ({ year: String(r.year), fires: r[key] }))} x="year" y="fires" name="Fire detections" color={FIRE} highlight={worstIdx} height={210} /> : <Loading />}
          </div>
          <div>
            <h2 className="text-[21px] font-semibold mb-1">Which months have the most fires?</h2>
            <p className="text-ink2 text-[15px] mb-2">All districts, 2019–2025.</p>
            {quarters ? <Bars data={quarters.map((q) => ({ months: MONTHS[q.quarter], fires: q.firms_fire_pixel_days }))} x="months" y="fires" name="Fire detections" color={FIRE} highlight={1} height={210} /> : <Loading />}
          </div>
        </div>
      </div>

      <Section title="Areas with the most fires" intro="The 8 areas (5 × 5 km) with the most fire detections since 2019.">
        {squares ? (
          <Table head={["Area", "District", "Fire detections", "Burned land (NASA MODIS)", "Long-term forest", ""]} align={["left", "left", "right", "right", "right", "right"]}
            rows={top.map((s) => [<b>{s.cell}</b>, s.district, fmt(s.fireDays), `${s.modisBurnedKm2.toFixed(1)} km²`, `${s.stableForestPct.toFixed(0)} %`,
              <button className="text-brand font-medium cursor-pointer hover:underline" onClick={() => navigate(`/analyse?view=layers&cell=${s.cell}`)}>View →</button>])} />
        ) : <Loading />}
      </Section>

      <details className="research-disclosure"><summary>Burned area and severity — 2022</summary><div className="disclosure-inner"><BurnedArea2022 /></div></details>
    </div>
  );
}
