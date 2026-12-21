import { useSearchParams } from "react-router-dom";
import { useSquares } from "../api/hooks";
import { Select } from "./ui";

/** The selected area lives in the web address (?cell=Z2_G050), so links and the browser back button work. */
export function useSelectedCell(fallback = "Z2_G050") {
  const [params, setParams] = useSearchParams();
  const cell = params.get("cell") ?? fallback;
  const setCell = (c: string) => setParams((p) => { p.set("cell", c); return p; }, { replace: true });
  return [cell, setCell] as const;
}

/** Drop-down of areas (5 × 5 km squares). Areas with detailed pictures in the demo come first, marked ★. */
export default function SquarePicker({ value, onChange, onlyDetail = false }: { value: string; onChange: (c: string) => void; onlyDetail?: boolean }) {
  const { data } = useSquares("All");
  const list = (data ?? []).filter((s) => !onlyDetail || s.hasDetailLayers)
    .sort((a, b) => Number(b.hasDetailLayers) - Number(a.hasDetailLayers) || a.cell.localeCompare(b.cell));
  const options = list.length ? list.map((s) => ({ value: s.cell, label: `${s.hasDetailLayers ? "★ " : ""}${s.cell} – ${s.district}` })) : [{ value, label: value }];
  return <Select label="Area" value={value} options={options} onChange={onChange} />;
}
