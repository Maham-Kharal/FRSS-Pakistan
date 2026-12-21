// The district and period chosen in the top bar. Every page reads them from here.
import { createContext, useContext, useState, type ReactNode } from "react";
import type { DistrictFilter, Period } from "../api/types";

export const PERIODS: Period[] = Array.from({ length: 31 }, (_, i) => `${2019 + Math.floor(i / 4)}_Q${(i % 4) + 1}`);
export const periodLabel = (p: Period) => p.replace("_", " ");

interface Filters { district: DistrictFilter; setDistrict: (d: DistrictFilter) => void; period: Period; setPeriod: (p: Period) => void }
const Ctx = createContext<Filters | null>(null);

export function FiltersProvider({ children }: { children: ReactNode }) {
  const [district, setDistrict] = useState<DistrictFilter>("All");
  const [period, setPeriod] = useState<Period>("2025_Q3");
  return <Ctx.Provider value={{ district, setDistrict, period, setPeriod }}>{children}</Ctx.Provider>;
}

export function useFilters() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFilters must be used inside FiltersProvider");
  return v;
}
