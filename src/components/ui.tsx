// Small building blocks used on every page. Simple design: white, thin grey lines, one green accent, no icons.
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useFilters } from "../state/filters";
import type { DistrictFilter } from "../api/types";

/** Page heading: title, one plain sentence, and optional controls on the right. */
export function PageHeader({ title, intro, children }: { title: string; intro: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-4 pb-6 mb-8 border-b border-line">
      <div className="flex-1 min-w-[280px]">
        <h1 className="text-[30px] font-semibold tracking-tight leading-tight">{title}</h1>
        <p className="text-ink2 mt-2 max-w-[760px]">{intro}</p>
      </div>
      {children && <div className="flex flex-wrap items-end gap-4">{children}</div>}
    </div>
  );
}

/** A section with a heading (h2) and an optional one-line explanation. */
export function Section({ title, intro, right, children, className = "" }: { title: string; intro?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`mb-12 ${className}`}>
      <div className="flex flex-wrap items-end gap-4 mb-4">
        <div className="flex-1 min-w-[240px]">
          <h2 className="text-[21px] font-semibold">{title}</h2>
          {intro && <p className="text-ink2 text-[15px] mt-1">{intro}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

/** A plain white panel with a thin border. */
export function Panel({ title, note, children, className = "" }: { title?: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`border border-line rounded-lg p-5 bg-white min-w-0 ${className}`}>
      {title && <h3 className="font-semibold text-[16px] mb-3">{title}</h3>}
      {children}
      {note && <p className="text-ink3 text-[13px] mt-3">{note}</p>}
    </div>
  );
}

/** One key number: big value, short label, optional note. No icons. */
export function Stat({ label, value, unit, note }: { label: string; value: ReactNode; unit?: string; note?: ReactNode }) {
  return (
    <div className="py-1">
      <div className="text-ink2 text-[14px]">{label}</div>
      <div className="text-[32px] font-semibold tabular leading-tight mt-1">
        {value}{unit && <span className="text-[16px] text-ink2 font-normal ml-1">{unit}</span>}
      </div>
      {note && <div className="text-ink3 text-[13px] mt-1">{note}</div>}
    </div>
  );
}

/** A row of key numbers separated by thin lines. */
export function StatRow({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 md:grid-cols-4 gap-y-4 border border-line rounded-lg divide-x divide-line [&>*]:px-5 py-4">{children}</div>;
}

/** Labelled drop-down. */
export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="flex flex-col gap-1 text-[14px]">
      <span className="text-ink2">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}
        className="border border-line rounded-md px-3 py-2 bg-white font-medium cursor-pointer min-w-0 max-w-full focus:outline-2 focus:outline-brand">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export const DISTRICT_OPTIONS: { value: DistrictFilter; label: string }[] = [
  { value: "All", label: "All three districts" }, { value: "Abbottabad", label: "Abbottabad" }, { value: "Mansehra", label: "Mansehra" }, { value: "Swat", label: "Swat" },
];
export const districtName = (d: DistrictFilter) => (d === "All" ? "the study area" : d);

/** The district chooser used in page headers. It changes the district on every page. */
export function DistrictPicker() {
  const { district, setDistrict } = useFilters();
  return <Select label="District" value={district} options={DISTRICT_OPTIONS} onChange={setDistrict} />;
}

/** Simple segmented choice (a few text buttons). */
export function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="flex flex-col gap-1 text-[14px]">
      {label && <span className="text-ink2">{label}</span>}
      <div className="flex flex-wrap gap-1 border border-line rounded-md p-1">
        {options.map((o) => (
          <button key={o.value} onClick={() => onChange(o.value)}
            className={`px-3 py-2 cursor-pointer rounded ${o.value === value ? "bg-brand text-white font-medium" : "bg-white text-ink2 hover:bg-soft"}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Button({ children, primary, onClick, disabled, type = "button", className = "" }: { children: ReactNode; primary?: boolean; onClick?: () => void; disabled?: boolean; type?: "button" | "submit"; className?: string }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-[15px] font-medium border cursor-pointer disabled:opacity-60 disabled:cursor-wait
        ${primary ? "bg-brand border-brand text-white hover:bg-brand-dark" : "bg-white border-line text-ink hover:bg-soft"} ${className}`}>
      {children}
    </button>
  );
}

/** Green text link with an arrow. */
export function More({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="text-brand font-medium hover:underline">{children} →</Link>;
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return <div className="min-h-24 grid place-items-center text-ink3 text-[14px]">{label}</div>;
}

export function ErrorBox({ error }: { error: unknown }) {
  return <div className="min-h-24 grid place-items-center text-[#9b2c0c] text-[14px] p-4 text-center">Could not load data: {String((error as Error)?.message ?? error)}</div>;
}

export function Legend({ items }: { items: { label: string; color: string; round?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] text-ink2">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-2">
          <i className={`inline-block size-3.5 border border-black/10 ${i.round ? "rounded-full" : "rounded-sm"}`} style={{ background: i.color }} />{i.label}
        </span>
      ))}
    </div>
  );
}

/** Grey note, or a light-green "good to know" box. */
export function Note({ children, box }: { children: ReactNode; box?: boolean }) {
  return box
    ? <div className="bg-brand-soft border-l-4 border-brand rounded-r-md px-4 py-3 text-[14px] text-ink2">{children}</div>
    : <p className="text-ink3 text-[13px]">{children}</p>;
}

/** Simple table with a light header row. */
export function Table({ head, rows, align }: { head: ReactNode[]; rows: ReactNode[][]; align?: ("left" | "right")[] }) {
  return (
    <div className="overflow-x-auto border border-line rounded-lg">
      <table className="w-full text-[15px]">
        <thead className="bg-soft text-ink2 text-[14px]">
          <tr>{head.map((h, i) => <th key={i} className={`font-medium px-4 py-2.5 ${align?.[i] === "right" ? "text-right" : "text-left"}`}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, k) => (
            <tr key={k} className="border-t border-line">
              {r.map((c, i) => <td key={i} className={`px-4 py-2.5 ${align?.[i] === "right" ? "text-right tabular" : ""}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
