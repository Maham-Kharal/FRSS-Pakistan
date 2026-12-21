// About: the project, how it works, our dataset, results by district, model accuracy, important notes, sources and team.
// Version 5: calmer layout – every section has the same shape (title, one sentence, then one table or one grid).
import type { ReactNode } from "react";
import { useDatasetStats, useModels, useSummary } from "../api/hooks";
import { Button, Loading, Note, Section, Table } from "../components/ui";
import { SPLIT_LABEL, fmt } from "../lib/colors";
import type { DistrictFilter, Split } from "../api/types";

const TEAM = ["Hafsa Riaz", "Maham Kharal", "Amna Iqbal"];

const STEPS: [string, string][] = [
  ["Collect", "Sentinel-2 photos and Sentinel-1 radar images for every area and season."],
  ["Prepare", "Mark clouds and snow, scale the values, split the areas into training, validation and test groups."],
  ["Learn", "AI models (Random Forest, U-Net) learn to find forest and land cover in every 10 × 10 m patch."],
  ["Measure", "Compare summers to find forest lost or gained; add NASA fire data and before/after burn maps."],
  ["Show", "This website turns the results into maps, charts and plain sentences."],
];

const USE: Record<Split, string> = { train: "The models learn from these areas", val: "Used to tune the model settings", test: "Kept aside – never seen while learning" };

function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  const head = Object.keys(rows[0]);
  const csv = [head.join(","), ...rows.map((r) => head.map((h) => JSON.stringify(r[h] ?? "")).join(","))].join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = name; a.click();
}

function useRow(d: DistrictFilter) {
  const now = useSummary(d, "2025_Q3").data;
  const then = useSummary(d, "2019_Q3").data;
  if (!now || !then) return null;
  return { District: d === "All" ? "All three districts" : d, "Area (km2)": Math.round(now.areaKm2), "Forest 2019 (%)": then.forestPct, "Forest 2025 (%)": now.forestPct,
    "Change (points)": now.forestPctChangeVs2019Q3, "Fire detections 2019-2026": now.fireDetections, "Burned 2022 (km2)": now.burned2022Km2 };
}

/** A two-column fact list: label on the left, value on the right. */
function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="border border-line rounded-lg divide-y divide-line">
      {rows.map(([k, v]) => (
        <div key={k} className="grid sm:grid-cols-[220px_1fr] gap-x-6 gap-y-1 px-5 py-3.5">
          <dt className="font-semibold">{k}</dt>
          <dd className="text-ink2">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function About() {
  const rows = [useRow("Abbottabad"), useRow("Mansehra"), useRow("Swat"), useRow("All")];
  const ready = rows.every(Boolean);
  const models = useModels().data;
  const st = useDatasetStats().data;
  const images = st ? st.parts.reduce((a, p) => a + p.images, 0) : 13082;

  return (
    <div className="max-w-[1120px] mx-auto">
      <div className="about-lead">
        <div>
          <h1>About FRSS Pakistan</h1>
          <p>A final year research project using satellite imagery and machine learning to monitor forests, land-cover change and wildfires in Abbottabad, Mansehra and Swat.</p>
          <p className="text-sm">University of Gujrat · BSCS 2023–2027</p>
        </div>
        <figure><img src={`${import.meta.env.BASE_URL}layers/Z3_G005/s2_2025_Q3.webp`} alt="Sentinel-2 summer satellite image of study area Z3_G005 in Swat" /><figcaption className="text-xs text-ink2 mt-2">Sentinel-2 · Swat · Summer 2025</figcaption></figure>
      </div>
      <Section title="How it works">
        <ol className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="border-t border-line pt-4">
              <div className="text-brand font-semibold text-[14px]">{String(i + 1).padStart(2,"0")}</div>
              <div className="font-semibold text-[17px] mt-0.5">{t}</div>
              <p className="text-ink2 text-[14px] mt-1.5 leading-relaxed">{d}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Disclosure title="Our dataset" intro="One consistent set of satellite images and labels for the whole study area, every three months from 2019 to 2026.">
        <Facts rows={[
          ["Study area", <>Abbottabad, Mansehra and Swat – <b className="text-ink">11,062 km²</b>, cut into <b className="text-ink">422 areas</b> of 5.12 × 5.12 km (62 · 155 · 205 areas).</>],
          ["Time period", <><b className="text-ink">31 seasons</b>, from winter 2019 to summer 2026 (one image set every three months).</>],
          ["Satellite data", <><b className="text-ink">Sentinel-2</b> optical photos (bands blue, green, red, near-infrared and two short-wave infrared, 10 m) and <b className="text-ink">Sentinel-1</b> radar (VV and VH), which sees through clouds.</>],
          ["Labels", <><b className="text-ink">Dynamic World</b> forest and land-cover maps (Google) for every image – used for training, not as ground truth – and <b className="text-ink">600 manually labelled reference points</b> under review for development and testing.</>],
          ["Change and fire data", <>Hansen Global Forest Change (forest loss), NASA <b className="text-ink">FIRMS</b> fire detections and NASA <b className="text-ink">MODIS</b> burned area.</>],
          ["Size", <><b className="text-ink">{fmt(images)}</b> image sets of 512 × 512 pixels, about 68 GB.</>],
          ["What it is used for", "Training and testing our forest, radar and land-cover models; measuring forest trends and change between summers; studying where and when fires happen and how much land burned in 2022."],
        ]} />
        {st && (
          <div className="mt-6">
            <h3 className="font-semibold mb-2">How the areas are divided</h3>
            <Table head={["Group", "Purpose", "Areas", "Clear images"]} align={["left", "left", "right", "right"]}
              rows={st.parts.map((p) => [<b>{SPLIT_LABEL[p.split]}</b>, USE[p.split], p.squares, fmt(p.usableOptical)])} />
            <div className="mt-2"><Note>The areas are divided by place, so test areas are new places for the models. The protocol reserves 120 reference points for development and 480 for the final test.</Note></div>
          </div>
        )}
      </Disclosure>

      <Disclosure title="Results by district" intro="Forest in summer (July – September) and fire activity, 2019 – 2026."
        right={ready && <Button onClick={() => downloadCsv("frss_district_summary.csv", rows as Record<string, unknown>[])}>Download CSV</Button>}>
        {ready ? (
          <Table head={["District", "Area", "Forest 2019", "Forest 2025", "Change", "Fire detections", "Burned in 2022"]}
            align={["left", "right", "right", "right", "right", "right", "right"]}
            rows={rows.map((r) => {
              const ch = r!["Change (points)"] ?? 0;
              return [r!.District === "All three districts" ? <b>All three districts</b> : r!.District, `${fmt(r!["Area (km2)"])} km²`, `${fmt(r!["Forest 2019 (%)"], 1)} %`,
                `${fmt(r!["Forest 2025 (%)"], 1)} %`, <span className={ch >= 0 ? "text-brand font-medium" : "text-fire font-medium"}>{ch >= 0 ? "+" : ""}{fmt(ch, 1)} points</span>,
                fmt(r!["Fire detections 2019-2026"]), `${fmt(r!["Burned 2022 (km2)"], 1)} km²`];
            })} />
        ) : <Loading />}
      </Disclosure>

      <Disclosure title="Model accuracy" intro="Final model evaluation is planned using the reserved 480 reference points. Results will appear after training and testing.">
        {models ? (
          <Table head={["Model", "Input", "Accuracy", "Status"]} align={["left", "left", "right", "left"]}
            rows={models.map((m) => [<b>{m.name}</b>, m.input, m.accuracy != null ? `${m.accuracy} %*` : "—",
              m.status === "reference" ? "Reference" : m.stage ? `Planned (stage ${m.stage})` : m.status])} />
        ) : <Loading />}
        <div className="mt-2"><Note>* First check on 95 development places only (preliminary).</Note></div>
      </Disclosure>

      <Disclosure title="Important to know">
        <Facts rows={[
          ["Forest", "Dense tree cover: trees cover at least half of the ground. National figures use a looser definition, so they show more forest."],
          ["Maps", "Today the maps come from Dynamic World labels, which can be wrong. Our own trained models will replace them."],
          ["Fire detections", "A NASA FIRMS hot spot seen on one day. One fire seen for 5 days counts 5 times."],
          ["Fire-associated loss", "Forest loss where fire was also detected. It does not prove that the fire caused the loss."],
          ["Change", "Forest gain is shown with low confidence; change up to 2026 is not yet confirmed."],
          ["Trust labels", "The current maps are reference data, not validated predictions. Final trust labels depend on model evaluation and geographical coverage."],
        ]} />
      </Disclosure>

      <section className="mt-10 mb-12">
        <h2 className="text-[21px] font-semibold mb-3">Frequently asked questions</h2>
        {FAQ.map(([question, answer]) => <details key={question} className="research-disclosure"><summary>{question}</summary><p className="disclosure-inner text-ink2 max-w-[780px]">{answer}</p></details>)}
      </section>
      <div className="grid md:grid-cols-2 gap-x-10">
        <Section title="Data sources">
          <ul className="space-y-1.5 text-ink2">
            <li>Sentinel-2 and Sentinel-1 – European Space Agency (Copernicus)</li>
            <li>Dynamic World land cover – Google</li>
            <li>FIRMS active fires and MODIS burned area – NASA</li>
            <li>Global Forest Change – Hansen, University of Maryland</li>
          </ul>
        </Section>
        <Section title="Project team">
          <p className="text-ink2">Final Year Project, BSCS 2023 – 2027, University of Gujrat</p>
          <ul className="mt-2 space-y-0.5">{TEAM.map((n) => <li key={n} className="font-medium">{n}</li>)}</ul>
          <p className="mt-2 text-ink2">Supervisor: <span className="text-ink font-medium">Dr. Muhammad Sami Ullah</span></p>
        </Section>
      </div>
    </div>
  );
}

const FAQ = [
  ["How do I analyse an area?", "Go to Analyse, search for a place or draw a box on the map. Choose the two summers, select the outputs and run the analysis."],
  ["Can I analyse any location?", "The research dataset covers 422 squares in Abbottabad, Mansehra and Swat. Locations outside those squares require trained-model inference, which is not available in the current preview."],
  ["What does forest cover mean?", "In this project, forest refers to dense tree cover. Reference points use a 50% tree-canopy threshold. It does not count grass or crops as forest."],
  ["Can I upload an image?", "The advanced selection option accepts appropriately prepared Sentinel-2 GeoTIFF imagery with six bands. The preview can read its location, but new model predictions require the real backend."],
  ["Are these live wildfire alerts?", "No. The site shows historical satellite fire detections. Multiple detections may refer to the same event."],
  ["How reliable are the results?", "Current forest maps are based on Dynamic World reference labels. Final trained-model accuracy is pending. Missing imagery and seasonal variation can affect results."],
] as const;

function Disclosure({ title, intro, right, children }: { title: string; intro?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return <details className="research-disclosure">
    <summary>{title}</summary>
    <div className="disclosure-inner">
      {(intro || right) && <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><p className="text-ink2 text-sm max-w-[760px]">{intro}</p>{right}</div>}
      {children}
    </div>
  </details>;
}
