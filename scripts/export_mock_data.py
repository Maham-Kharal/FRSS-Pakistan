"""Export real project data as the frontend's mock (dummy) data.

Reads (read only): Desktop/Forest_Dataset and Desktop/Fyp/research.
Writes: src/mocks/data/*.json      -> answers of the fake API (MSW)
        public/layers/**            -> map images, reprojected to Web Mercator (EPSG:3857)
Run from the project folder:  python scripts/export_mock_data.py
Later the real backend (FastAPI + PostGIS + TiTiler) returns the same JSON shapes.
"""
import glob, json, os
import numpy as np, pandas as pd, rasterio
from PIL import Image
from rasterio.warp import reproject, calculate_default_transform, transform as wtransform, Resampling
from rasterio.transform import from_origin

DS = r"C:\Users\User 1\Desktop\Forest_Dataset"
DV = r"C:\Users\User 1\Desktop\Fyp\research"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = os.path.join(ROOT, "src", "mocks", "data"); LY = os.path.join(ROOT, "public", "layers")
os.makedirs(JS, exist_ok=True); os.makedirs(LY, exist_ok=True)
DIST = {"Z1": "Abbottabad", "Z2": "Mansehra", "Z3": "Swat"}
UTM, WM = "EPSG:32643", "EPSG:3857"
PERIODS = [f"{y}_Q{q}" for y in range(2019, 2027) for q in range(1, 5)][:31]
SHOWCASE = ["Z2_G050", "Z2_G049", "Z1_G014", "Z1_G009", "Z3_G005", "Z2_G052"]
FULL_S2 = {"Z2_G050"}                                          # S2 picture for every quarter
P = lambda k, c, p: os.path.join(DS, f"{DIST[c[:2]]}_Forest_Dataset", c, p, f"{k}_{c}_{p}.tif")
def save(name, obj): json.dump(obj, open(os.path.join(JS, name), "w"), separators=(",", ":"), default=float)
def hexrgb(h): return [int(h[i:i + 2], 16) for i in (1, 3, 5)]

# ---------- reprojection to Web Mercator ----------
def to_wm(arr, transform, nodata, categorical):
    """arr: (bands, h, w) in UTM. returns (bands, H, W) in EPSG:3857, bounds as [[south, west], [north, east]]."""
    b, h, w = arr.shape
    left, top = transform.c, transform.f; right, bottom = left + w * transform.a, top + h * transform.e
    dt, W, H = calculate_default_transform(UTM, WM, w, h, left, bottom, right, top)
    out = np.full((b, H, W), nodata, arr.dtype)
    for i in range(b):
        reproject(arr[i], out[i], src_transform=transform, src_crs=UTM, dst_transform=dt, dst_crs=WM,
                  src_nodata=nodata, dst_nodata=nodata, resampling=Resampling.nearest if categorical else Resampling.bilinear)
    x0, y1 = dt.c, dt.f; x1, y0 = x0 + W * dt.a, y1 + H * dt.e
    lons, lats = wtransform(WM, "EPSG:4326", [x0, x1], [y0, y1])
    return out, [[round(lats[0], 6), round(lons[0], 6)], [round(lats[1], 6), round(lons[1], 6)]]

def paint(cat, colours):
    img = np.zeros(cat.shape + (4,), "uint8")
    for v, c in colours.items():
        m = cat == v; img[m, :3] = hexrgb(c); img[m, 3] = 255
    return img

FOREST = {1: "#1f7a3a", 0: "#e9e2c6"}
DW = {0: "#419bdf", 1: "#397d49", 2: "#88b053", 3: "#7a87c6", 4: "#e49635", 5: "#dfc35a", 6: "#c4281b", 7: "#a59b8f", 8: "#b39fe1"}
SEV = {0: "#d9d9d9", 1: "#cfe8c4", 2: "#fde68a", 3: "#f59e0b", 4: "#dc2626", 5: "#7f1d1d"}

def cat_layer(path_in, colours, path_out):
    with rasterio.open(path_in) as r: a = r.read(1); t = r.transform
    out, bounds = to_wm(a[None], t, 255, True)
    Image.fromarray(paint(out[0], colours)).save(path_out, optimize=True); return bounds

def s2_layer(cell, period, path_out):
    with rasterio.open(P("S2", cell, period)) as r: a = r.read([3, 2, 1]).astype("float32"); t = r.transform
    a[~np.isfinite(a)] = np.nan
    lo, hi = np.nanpercentile(a, 2), np.nanpercentile(a, 98)
    v = (np.clip((a - lo) / (hi - lo), 0, 1) ** .8 * 254 + 1); v[np.isnan(v)] = 0
    out, bounds = to_wm(v.astype("uint8"), t, 0, False)
    rgba = np.dstack([out[0], out[1], out[2], np.where(out.max(0) > 0, 255, 0).astype("uint8")])
    Image.fromarray(rgba).save(path_out, "WEBP", quality=78); return bounds

def s1_layer(cell, period, path_out):
    with rasterio.open(P("S1", cell, period)) as r: a = r.read(1).astype("float32"); t = r.transform
    lo, hi = np.nanpercentile(a, 2), np.nanpercentile(a, 98)
    v = np.clip((np.nan_to_num(a, nan=lo) - lo) / (hi - lo), 0, 1) * 254 + 1
    out, bounds = to_wm(v.astype("uint8")[None], t, 0, False)
    g = out[0]; Image.fromarray(np.dstack([g, g, g, np.where(g > 0, 255, 0).astype("uint8")])).save(path_out, "WEBP", quality=78)
    return bounds

# ---------- squares (all 422) ----------
sp = pd.read_csv(os.path.join(DV, "splits", "split_v2.csv"))
rk = pd.read_csv(os.path.join(DV, "fire", "fire_square_ranking_2019_2025_v1.csv")).set_index("cell")
bn = pd.read_csv(os.path.join(DV, "fire", "burned_2022_fire_affected_squares_v1.csv")).set_index("cell")
sl = pd.read_csv(os.path.join(DV, "prep", "sample_list_v1.csv"))
features, squares = [], []
for r in sp.itertuples():
    xs = [r.x_min, r.x_min + 5120, r.x_min + 5120, r.x_min, r.x_min]; ys = [r.y_min, r.y_min, r.y_min + 5120, r.y_min + 5120, r.y_min]
    lon, lat = wtransform(UTM, "EPSG:4326", xs, ys)
    k = rk.loc[r.cell]
    sq = {"cell": r.cell, "district": r.district, "split": r.split, "elevationM": round(r.elev_mean_m, 0),
          "stableForestPct": round(float(k.stable_forest_pct), 1), "fireDays": int(k.fire_pixel_days),
          "modisBurnedKm2": round(float(k.burned_km2), 2), "quartersWithFire": int(k.quarters_with_fire),
          "fireRank": int(k.rank_fire), "dnbrBurned2022Km2": round(float(bn.loc[r.cell, "burned_km2_027"]), 2) if r.cell in bn.index else None,
          "center": [round(float(np.mean(lat[:4])), 5), round(float(np.mean(lon[:4])), 5)], "hasDetailLayers": r.cell in SHOWCASE}
    squares.append(sq)
    features.append({"type": "Feature", "properties": {"cell": r.cell},
                     "geometry": {"type": "Polygon", "coordinates": [[[round(a, 5), round(b, 5)] for a, b in zip(lon, lat)]]}})
save("squares.json", squares)
save("squares_geo.json", {"type": "FeatureCollection", "features": features})
print("squares", len(squares))

# ---------- forest % per square per quarter (all 13,082 images) ----------
ts = {}
q = sl.set_index(["cell", "period"])
for i, c in enumerate(sp.cell):
    rows = []
    for p in PERIODS:
        with rasterio.open(P("MASK", c, p)) as r: m = r.read(1)[::4, ::4]
        k = int((m != 255).sum())
        rows.append({"period": p, "forestPct": round(100 * int((m == 1).sum()) / k, 1) if k else None,
                     "unknownPct": round(float(q.loc[(c, p), "label_unknown_pct"]), 1), "cloudGapPct": round(float(q.loc[(c, p), "s2_gap_pct"]), 1),
                     "usableOptical": bool(q.loc[(c, p), "usable_optical"])})
    ts[c] = rows
    if i % 50 == 0: print("timeseries", i, flush=True)
save("timeseries.json", ts)

# district and overall forest % per quarter (pixel-weighted from the same numbers is not exact, so recompute counts)
def area_series(cells):
    out = []
    for j, p in enumerate(PERIODS):
        v = [ts[c][j]["forestPct"] for c in cells if ts[c][j]["forestPct"] is not None]
        out.append({"period": p, "forestPct": round(float(np.mean(v)), 1) if v else None})
    return out
save("forest_trend.json", {"All": area_series(list(sp.cell)), **{d: area_series(list(sp[sp.district == d].cell)) for d in DIST.values()}})

# ---------- district mosaics of the stable label ----------
dist_layers = {}
for z, d in DIST.items():
    cells = sp[sp.zone == z]
    x0, y1 = cells.x_min.min(), cells.y_min.max() + 5120; x1, y0 = cells.x_min.max() + 5120, cells.y_min.min()
    W, H = int((x1 - x0) / 80), int((y1 - y0) / 80)
    m = np.full((H, W), 255, "uint8")
    for r in cells.itertuples():
        with rasterio.open(os.path.join(DV, "prep", "stable_labels_v1", f"STABLE_{r.cell}.tif")) as s:
            a = s.read(1, out_shape=(64, 64), resampling=Resampling.mode)
        col, row = int((r.x_min - x0) / 80), int((y1 - r.y_min - 5120) / 80)
        a = np.where(a == 255, 254, a); m[row:row + 64, col:col + 64] = a
    out, bounds = to_wm(m[None], from_origin(x0, y1, 80, 80), 255, True)
    Image.fromarray(paint(out[0], {1: "#1f7a3a", 0: "#e9e2c6", 254: "#cfcfcf"})).save(os.path.join(LY, f"stable_{d}.png"), optimize=True)
    dist_layers[d] = {"url": f"/layers/stable_{d}.png", "bounds": bounds}
print("mosaics done")

# ---------- detail layers for showcase squares ----------
detail = {}
for c in SHOWCASE:
    dd = os.path.join(LY, c); os.makedirs(dd, exist_ok=True)
    L = {"periods": {}}
    for p in PERIODS:
        e = {"mask": f"/layers/{c}/mask_{p}.png"}
        L["bounds"] = cat_layer(P("MASK", c, p), FOREST, os.path.join(dd, f"mask_{p}.png"))
        if c in FULL_S2 or p.endswith("Q3"):
            s2_layer(c, p, os.path.join(dd, f"s2_{p}.webp")); e["s2"] = f"/layers/{c}/s2_{p}.webp"
        L["periods"][p] = e
    cat_layer(P("LC", c, "2025_Q3"), DW, os.path.join(dd, "lc_2025_Q3.png")); L["periods"]["2025_Q3"]["lc"] = f"/layers/{c}/lc_2025_Q3.png"
    s1_layer(c, "2025_Q3", os.path.join(dd, "s1_2025_Q3.webp")); L["periods"]["2025_Q3"]["s1"] = f"/layers/{c}/s1_2025_Q3.webp"
    cat_layer(os.path.join(DV, "prep", "stable_labels_v1", f"STABLE_{c}.tif"), FOREST, os.path.join(dd, "stable.png")); L["stable"] = f"/layers/{c}/stable.png"
    cat_layer(os.path.join(DV, "fire", "dnbr_2022_pairE", f"SEV_{c}.tif"), SEV, os.path.join(dd, "sev_2022.png")); L["burnSeverity2022"] = f"/layers/{c}/sev_2022.png"
    s2_layer(c, "2021_Q4", os.path.join(dd, "s2_2021_Q4.webp")); s2_layer(c, "2022_Q2", os.path.join(dd, "s2_2022_Q2.webp"))
    L["burnBefore"], L["burnAfter"] = f"/layers/{c}/s2_2021_Q4.webp", f"/layers/{c}/s2_2022_Q2.webp"
    # land-cover share 2025 Q3
    with rasterio.open(P("LC", c, "2025_Q3")) as r: lc = r.read(1)
    v, n = np.unique(lc[lc != 255], return_counts=True)
    L["landCover2025Q3"] = {int(a): round(100 * b / n.sum(), 1) for a, b in zip(v, n)}
    # severity km2 2022
    with rasterio.open(os.path.join(DV, "fire", "dnbr_2022_pairE", f"SEV_{c}.tif")) as r: sv = r.read(1)
    L["severityKm2"] = {k: round(int((sv == i).sum()) * 1e-4, 2) for i, k in enumerate(["notVegetation", "unburned", "low", "moderateLow", "moderateHigh", "high"])}
    detail[c] = L
    print("detail", c, flush=True)
save("layers.json", {"districts": dist_layers, "squares": detail})

# ---------- district land cover 2025 Q3 ----------
lcs = {}
for d in DIST.values():
    tot = np.zeros(9)
    for c in sp[sp.district == d].cell:
        with rasterio.open(P("LC", c, "2025_Q3")) as r: m = r.read(1)[::4, ::4]
        tot += np.bincount(m[m != 255].ravel(), minlength=9)[:9]
    lcs[d] = {int(i): round(100 * tot[i] / tot.sum(), 1) for i in range(9)}
save("landcover.json", lcs)

# ---------- fire tables ----------
F = os.path.join(DV, "fire")
firms = pd.read_csv(os.path.join(F, "firms_by_year_v1.csv")).drop(columns=["note"], errors="ignore")
modis = pd.read_csv(os.path.join(F, "modis_burned_km2_by_year_v1.csv"))
qt = pd.read_csv(os.path.join(F, "fire_by_quarter_2019_2025_v1.csv"))
bd = pd.read_csv(os.path.join(F, "burned_2022_by_district_v1.csv"))
save("fire.json", {"firmsByYear": firms.to_dict("records"), "modisByYear": modis.to_dict("records"),
                   "byQuarter": qt.to_dict("records"), "burn2022ByDistrict": bd.to_dict("records")})
print("all done")
