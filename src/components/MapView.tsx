// Interactive map used on several pages (Leaflet). Shows base map, district forest layers,
// clickable square outlines and fire circles. Square-level images are passed in as children.
import { useEffect, useMemo, type ReactNode } from "react";
import { CircleMarker, GeoJSON, ImageOverlay, LayersControl, MapContainer, ScaleControl, TileLayer, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import type { FeatureCollection } from "geojson";
import { useDistrictLayers, useSquares, useSquaresGeo } from "../api/hooks";
import type { DistrictFilter, Square } from "../api/types";
import { DISTRICTS } from "../lib/colors";

interface Props {
  district?: DistrictFilter;
  showStable?: boolean;
  stableOpacity?: number;
  showFire?: boolean;
  squareColor?: (s: Square) => string | null;     // fill colour per square (null = outline only)
  selected?: string;
  onSelect?: (cell: string) => void;
  focus?: L.LatLngBoundsExpression;               // zoom here instead of the district
  colorKey?: string;                              // change it to redraw the square colours
  children?: ReactNode;
  className?: string;
}

/** Zooms to the focus box or the district. Refits only when the target changes (so the user's own panning is kept)
 *  and when the map box changes size (Leaflet does not notice layout changes by itself). */
function FitTo({ district, focus, squares }: { district: DistrictFilter; focus?: L.LatLngBoundsExpression; squares?: Square[] }) {
  const map = useMap();
  const target = useMemo(() => {
    if (focus) return L.latLngBounds(focus as L.LatLngBoundsLiteral);
    const list = squares?.filter((s) => district === "All" || s.district === district);
    return list?.length ? L.latLngBounds(list.map((s) => s.center)).pad(0.08) : null;
  }, [district, focus && L.latLngBounds(focus as L.LatLngBoundsLiteral).toBBoxString(), squares]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!target) return;
    const fit = () => { map.invalidateSize(); if (map.getSize().y > 0) map.fitBounds(target, { padding: [12, 12], animate: false }); };
    fit();
    let last = "";
    const ro = new ResizeObserver(([e]) => {
      const k = `${Math.round(e.contentRect.width)}x${Math.round(e.contentRect.height)}`;
      if (k !== last) { last = k; fit(); }
    });
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map, target]);
  return null;
}

export default function MapView({ district = "All", showStable = true, stableOpacity = 0.85, showFire = false, squareColor, colorKey = "", selected, onSelect, focus, children, className = "" }: Props) {
  const { data: squares } = useSquares("All");
  const { data: geo } = useSquaresGeo();
  const { data: layers } = useDistrictLayers();
  const byCell = new Map(squares?.map((s) => [s.cell, s]));

  return (
    <MapContainer center={[34.6, 72.9]} zoom={8} className={`rounded-lg border border-line ${className}`} zoomSnap={0.25} preferCanvas>
      <LayersControl position="topright">
        <LayersControl.BaseLayer checked name="Map">
          <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}" maxNativeZoom={16} attribution="Tiles &copy; Esri" />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer name="Satellite">
          <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" attribution="Imagery &copy; Esri" />
        </LayersControl.BaseLayer>
      </LayersControl>
      <ScaleControl position="bottomleft" imperial={false} />
      <FitTo district={district} focus={focus} squares={squares} />

      {showStable && layers && DISTRICTS.filter((d) => district === "All" || d === district).map((d) => (
        <ImageOverlay key={d} url={layers[d].url} bounds={layers[d].bounds} opacity={stableOpacity} />
      ))}

      {children}

      {geo && squares && (
        <GeoJSON key={`${selected}-${district}-${!!squareColor}-${colorKey}`} data={geo as unknown as FeatureCollection}
          style={(f) => {
            const s = byCell.get(f?.properties.cell);
            const fill = s && squareColor ? squareColor(s) : null;
            const hidden = s && district !== "All" && s.district !== district;
            return { color: f?.properties.cell === selected ? "#1c2420" : "#6b756f", weight: f?.properties.cell === selected ? 3 : 0.3,
              opacity: hidden ? 0 : f?.properties.cell === selected ? 1 : 0.3, fillColor: fill ?? "#000", fillOpacity: hidden ? 0 : fill ? 0.8 : 0 };
          }}
          onEachFeature={(f, layer) => {
            const s = byCell.get(f.properties.cell);
            if (s) layer.bindTooltip(`<b>Area ${s.cell}</b> (${s.district})<br/>Long-term forest: ${s.stableForestPct}%<br/>Fire detections since 2019: ${s.fireDays}<br/><i>Click to open</i>`, { sticky: true });
            layer.on("click", () => onSelect?.(f.properties.cell));
          }} />
      )}

      {showFire && squares?.filter((s) => s.fireDays > 0 && (district === "All" || s.district === district)).map((s) => (
        <CircleMarker key={s.cell} center={s.center} radius={2 + Math.sqrt(s.fireDays) * 0.7}
          pathOptions={{ color: "#fff", weight: 1, fillColor: "#c2410c", fillOpacity: 0.7 }} eventHandlers={{ click: () => onSelect?.(s.cell) }}>
          <Tooltip>Area {s.cell}: {s.fireDays} fire detections since 2019</Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
