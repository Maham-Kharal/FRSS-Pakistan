import type { District, Split } from "../api/types";

/** The whole design uses one accent (green), grey for comparison and a muted orange for fire data only. */
export const GREEN = "#2d7a46";
export const GREY = "#9aa39e";
export const FIRE = "#c2410c";
export const FIRE_LIGHT = "#f0b8a0";
/** Kept for small dots in tables only (charts compare one district against the average instead). */
export const DISTRICT_COLOR: Record<District, string> = { Abbottabad: GREEN, Mansehra: GREEN, Swat: GREEN };
export const DISTRICTS: District[] = ["Abbottabad", "Mansehra", "Swat"];
export const SPLIT_COLOR: Record<Split, string> = { train: "#2d7a46", val: "#8cbf9c", test: "#c9cfcb" };
export const SPLIT_LABEL: Record<Split, string> = { train: "Training", val: "Validation", test: "Test" };

/** Dynamic World land-cover classes, id = array index. */
export const LC_CLASSES: { name: string; color: string }[] = [
  { name: "Water", color: "#419bdf" }, { name: "Trees", color: "#397d49" }, { name: "Grass", color: "#88b053" },
  { name: "Flooded vegetation", color: "#7a87c6" }, { name: "Crops", color: "#e49635" }, { name: "Shrub & scrub", color: "#dfc35a" },
  { name: "Built-up", color: "#c4281b" }, { name: "Bare ground", color: "#a59b8f" }, { name: "Snow & ice", color: "#b39fe1" },
];

export const SEVERITY = [
  { key: "unburned", name: "Unburned", color: "#cfe8c4" }, { key: "low", name: "Low", color: "#fde68a" },
  { key: "moderateLow", name: "Moderate-low", color: "#f59e0b" }, { key: "moderateHigh", name: "Moderate-high", color: "#dc2626" },
  { key: "high", name: "High", color: "#7f1d1d" }, { key: "notVegetation", name: "Not vegetation", color: "#d9d9d9" },
] as const;

export const fmt = (n: number | null | undefined, digits = 0) =>
  n === null || n === undefined ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Plain names for seasons (quarters). */
export const SEASON: Record<string, string> = { Q1: "Winter", Q2: "Spring", Q3: "Summer", Q4: "Autumn" };
export const seasonLabel = (p: string) => `${SEASON[p.slice(5)]} ${p.slice(0, 4)}`;
export const MONTHS: Record<string, string> = { Q1: "Jan–Mar", Q2: "Apr–Jun", Q3: "Jul–Sep", Q4: "Oct–Dec" };
