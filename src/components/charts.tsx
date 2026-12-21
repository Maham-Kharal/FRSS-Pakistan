// Chart components (Recharts). Simple style: green for the main value, grey for comparison, light grid, readable labels.
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { GREEN } from "../lib/colors";

const axis = { fontSize: 13, fill: "#6b756f" };
const grid = <CartesianGrid stroke="#edf0ee" vertical={false} />;
const tip = { contentStyle: { borderRadius: 8, border: "1px solid #e2e7e4", fontSize: 14 }, cursor: { fill: "#f5f8f6" } };

export interface Series { key: string; name: string; color: string; dashed?: boolean }

export function Lines({ data, x, series, unit = "", yMax, height = 300 }: { data: object[]; x: string; series: Series[]; unit?: string; yMax?: number; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: -6, bottom: 0 }}>
        {grid}
        <XAxis dataKey={x} tick={axis} tickLine={false} axisLine={{ stroke: "#cfd6d2" }} interval="preserveStartEnd" minTickGap={16} />
        <YAxis tick={axis} tickLine={false} axisLine={false} domain={[0, yMax ?? "auto"]} ticks={yMax ? [0, 1, 2, 3, 4, 5].map((i) => (yMax * i) / 5) : undefined} unit={unit} width={52} />
        <Tooltip {...tip} formatter={(v) => `${v}${unit}`} />
        {series.length > 1 && <Legend iconType="plainline" wrapperStyle={{ fontSize: 14 }} />}
        {series.map((s) => (
          <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={s.dashed ? 2 : 3} strokeDasharray={s.dashed ? "6 5" : undefined}
            dot={s.dashed ? false : { r: 3.5, strokeWidth: 0, fill: s.color }} activeDot={{ r: 6 }} connectNulls />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Bars({ data, x, y, color = GREEN, highlight, highlightColor, unit = "", label = true, height = 300, name }: { data: object[]; x: string; y: string; color?: string; highlight?: number; highlightColor?: string; unit?: string; label?: boolean; height?: number; name?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 24, right: 6, left: -6, bottom: 0 }}>
        {grid}
        <XAxis dataKey={x} tick={axis} tickLine={false} axisLine={{ stroke: "#cfd6d2" }} />
        <YAxis tick={axis} tickLine={false} axisLine={false} unit={unit} width={52} />
        <Tooltip {...tip} />
        <Bar dataKey={y} name={name ?? y} radius={[3, 3, 0, 0]} maxBarSize={44}>
          {data.map((_, i) => <Cell key={i} fill={i === highlight ? (highlightColor ?? color) : color} fillOpacity={highlight === undefined || i === highlight ? 1 : 0.45} />)}
          {label && <LabelList dataKey={y} position="top" style={{ fontSize: 13, fill: "#1c2420", fontWeight: 600 }} />}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GroupedBars({ data, x, series, unit = "", height = 300 }: { data: object[]; x: string; series: Series[]; unit?: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 24, right: 6, left: -6, bottom: 0 }} barGap={4}>
        {grid}
        <XAxis dataKey={x} tick={axis} tickLine={false} axisLine={{ stroke: "#cfd6d2" }} />
        <YAxis tick={axis} tickLine={false} axisLine={false} unit={unit} width={52} />
        <Tooltip {...tip} />
        <Legend wrapperStyle={{ fontSize: 14 }} />
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[3, 3, 0, 0]} maxBarSize={40}>
            <LabelList dataKey={s.key} position="top" formatter={(v) => Math.round(Number(v))} style={{ fontSize: 13, fill: "#1c2420", fontWeight: 600 }} />
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Horizontal bars with labels: easy to read lists such as "share of each land-cover type". */
export function BarList({ rows, max = 100, unit = "%" }: { rows: { label: string; value: number; color?: string; extra?: string }[]; max?: number; unit?: string }) {
  return (
    <div className="flex flex-col gap-3">
      {rows.map((r) => (
        <div key={r.label} className="text-[15px]">
          <div className="flex items-center gap-2">
            {r.color && <i className="size-3 rounded-sm shrink-0 border border-black/10" style={{ background: r.color }} />}{r.label}
            <span className="ml-auto tabular"><b>{r.value}{unit}</b>{r.extra && <span className="text-ink3"> · {r.extra}</span>}</span>
          </div>
          <div className="h-2 bg-soft rounded mt-1"><div className="h-2 rounded" style={{ width: `${Math.min(100, (r.value / max) * 100)}%`, background: r.color ?? GREEN }} /></div>
        </div>
      ))}
    </div>
  );
}
