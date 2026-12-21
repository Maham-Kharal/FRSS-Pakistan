import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Analyse from "./Analyse";
import Maps from "./Maps";
import Fires from "./Fires";
import { useForestTrend } from "../api/hooks";
import { Lines } from "../components/charts";
import { GREEN, GREY } from "../lib/colors";
import { DistrictPicker, Loading } from "../components/ui";
import { useFilters } from "../state/filters";

const VIEWS = [
  { id: "custom", label: "Custom analysis" },
  { id: "layers", label: "Map layers" },
  { id: "fires", label: "Fire history" },
] as const;
type View = typeof VIEWS[number]["id"];

function DistrictTrends() {
  const { district } = useFilters();
  const trend = useForestTrend(district).data;
  const all = useForestTrend("All").data;
  const data = Array.from({ length: 8 }, (_, i) => 2019 + i).map((year) => ({
    year: String(year),
    here: trend?.find((t) => t.period === `${year}_Q3`)?.forestPct ?? null,
    all: all?.find((t) => t.period === `${year}_Q3`)?.forestPct ?? null,
  }));
  return <details className="research-disclosure mt-6">
    <summary>District-wide forest trends</summary>
    <div className="disclosure-inner">
      <DistrictPicker />
      <div className="mt-4">{trend && all ? <Lines data={data} x="year" unit="%" yMax={100} height={280}
        series={district === "All" ? [{ key: "here", name: "All districts", color: GREEN }] : [{ key: "here", name: district, color: GREEN }, { key: "all", name: "All districts", color: GREY, dashed: true }]} /> : <Loading />}</div>
      <p className="text-sm text-ink2">Summer (Q3) comparisons. Dynamic World reference data in the current research preview.</p>
    </div>
  </details>;
}

export default function AnalysisWorkspace() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("view");
  const view: View = raw === "layers" || raw === "fires" ? raw : "custom";
  // Retain custom selection/results while browsing the other views. Mount expensive maps only when needed.
  const [customVisited, setCustomVisited] = useState(view === "custom");
  useEffect(() => { if (view === "custom") setCustomVisited(true); }, [view]);
  const changeView = (next: View) => {
    if (next === "custom") setCustomVisited(true);
    setParams(p => { if (next === "custom") p.delete("view"); else p.set("view", next); return p; });
  };
  return <div className="analysis-workspace">
    <div className="workspace-heading">
      <div><h1>Analyse</h1><p>Select a location and explore forest, land-cover or fire data.</p></div>
      <span className="workspace-source">Historical dataset · 2019–2026</span>
    </div>
    <nav className="workspace-tabs" aria-label="Analysis views">
      {VIEWS.map(v => <button key={v.id} type="button" aria-current={view === v.id ? "page" : undefined} className={view === v.id ? "active" : ""} onClick={() => changeView(v.id)}>{v.label}</button>)}
    </nav>
    <p className="text-xs text-ink2 mb-4">Research preview · current forest and land-cover maps use reference data; final model evaluation is pending.</p>
    <div className="workspace-panel">
      {(customVisited || view === "custom") && <div hidden={view !== "custom"}><Analyse /></div>}
      {view === "layers" && <><Maps /><DistrictTrends /></>}
      {view === "fires" && <Fires />}
    </div>
  </div>;
}
