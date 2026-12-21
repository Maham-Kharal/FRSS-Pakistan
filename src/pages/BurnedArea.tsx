// "Land burned in 2022" section of the Fires page: before/after photos, burn severity map, numbers by district.
import { useState } from "react";
import { ImageOverlay } from "react-leaflet";
import L from "leaflet";
import { useBurn2022, useSquareLayers } from "../api/hooks";
import { Legend, Loading, Note, Section, Table } from "../components/ui";
import { BarList } from "../components/charts";
import MapView from "../components/MapView";
import SquarePicker, { useSelectedCell } from "../components/SquarePicker";
import { SEVERITY, fmt } from "../lib/colors";
import { useFilters } from "../state/filters";

// Plain names for the burn classes (the "high" class is tiny – 0.08 km² in total – so it is shown together with "strong").
const PLAIN: Record<string, string> = { unburned: "Not burned", low: "Light", moderateLow: "Moderate", moderateHigh: "Strong" };
const SEV_SIMPLE = SEVERITY.filter((s) => s.key in PLAIN).map((s) => ({ ...s, name: PLAIN[s.key] }));

export function BurnedArea2022() {
  const { district } = useFilters();
  const [cell, setCell] = useSelectedCell();
  const [split, setSplit] = useState(50);
  const burn = useBurn2022().data;
  const layers = useSquareLayers(cell);
  const L_ = layers.data;
  const row = burn?.find((b) => b.district === (district === "All" ? "All" : district));

  return (
    <Section title="Land burned in 2022"
      intro={<>2022 was the worst fire year. We compared satellite photos from before (autumn 2021) and after (spring 2022) the fire season.
        {row && <> In {district === "All" ? "the three districts" : district} the upper estimate is <b className="text-ink">{fmt(row.dnbr_burned_km2, 1)} km²</b> of burned land, in {row.fire_affected_squares} areas.</>}</>}
      right={<SquarePicker value={cell} onChange={setCell} onlyDetail />}>
      <div className="grid lg:grid-cols-2 gap-8">
        <div>
          <h3 className="font-semibold text-[17px] mb-1">Before and after</h3>
          <p className="text-ink2 text-[15px] mb-3">Drag the slider: left part = before the fires, right part = after. Compare the imagery; colour alone does not prove burning.</p>
          {L_ ? (
            <div className="relative h-[420px] rounded-lg overflow-hidden select-none border border-line">
              <img src={L_.burnAfter} className="absolute inset-0 size-full object-cover" alt="After the 2022 fire season" />
              <img src={L_.burnBefore} className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} alt="Before the 2022 fire season" />
              <div className="absolute inset-y-0 w-[3px] bg-white -translate-x-1/2 pointer-events-none" style={{ left: `${split}%` }} />
              <span className="absolute left-3 top-3 bg-white/90 text-[13px] px-2 py-0.5 rounded">Before · autumn 2021</span>
              <span className="absolute right-3 top-3 bg-white/90 text-[13px] px-2 py-0.5 rounded">After · spring 2022</span>
            </div>
          ) : layers.isLoading ? <Loading /> : <Note>No photos for this area in the demo version.</Note>}
          <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Compare before and after" className="w-full mt-3 accent-brand" />
        </div>
        <div>
          <h3 className="font-semibold text-[17px] mb-1">How badly did it burn?</h3>
          <p className="text-ink2 text-[15px] mb-3">Yellow = lightly burned, orange = moderately, red = strongly burned. Grey = rock, roads or buildings.</p>
          <MapView district={district} focus={L_ ? L.latLngBounds(L_.bounds) : undefined} selected={cell} onSelect={setCell} showStable={false} className="h-[420px]">
            {L_ && <ImageOverlay url={L_.burnSeverity2022} bounds={L_.bounds} />}
          </MapView>
          <div className="mt-3"><Legend items={[...SEV_SIMPLE.map((s) => ({ label: s.name, color: s.color })), { label: "Not vegetation", color: "#d9d9d9" }]} /></div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-8 mt-8">
        <div>
          <h3 className="font-semibold text-[17px] mb-3">Area {cell}: land by burn level (km²)</h3>
          {L_ ? <BarList unit=" km²" max={26.2} rows={SEV_SIMPLE.map((s) => ({ label: s.name, value: +(L_.severityKm2[s.key] + (s.key === "moderateHigh" ? L_.severityKm2.high : 0)).toFixed(1), color: s.color }))} /> : <Loading />}
        </div>
        <div>
          <h3 className="font-semibold text-[17px] mb-3">Burned land by district (2022)</h3>
          {burn ? (
            <Table head={["District", "Areas with fire", "Our estimate", "NASA MODIS"]} align={["left", "right", "right", "right"]}
              rows={burn.map((b) => [b.district === "All" ? <b>Total</b> : b.district, b.fire_affected_squares, `${fmt(b.dnbr_burned_km2, 1)} km²`, `${fmt(b.modis_km2, 1)} km²`])} />
          ) : <Loading />}
          <div className="mt-3"><Note>dNBR is an upper estimate, based on 10 m imagery. MODIS is a separate 500 m reference product; their results are not directly interchangeable.</Note></div>
        </div>
      </div>
    </Section>
  );
}
