/**
 * Reads the header of an uploaded GeoTIFF IN THE BROWSER (nothing is sent anywhere) and finds:
 * size in pixels, number of bands, and where on Earth the image is (box in degrees).
 * Supports normal TIFF (not BigTIFF) in WGS 84 degrees (EPSG:4326), UTM north (EPSG:326xx, how Sentinel-2 is delivered)
 * and Web Mercator (EPSG:3857). Only the header is read, so even large files are fast.
 */
export interface TiffInfo { width: number; height: number; bands: number; epsg: number | null; bbox: [number, number, number, number] | null }

const SIZES: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };

async function bytes(f: File, start: number, len: number) { return new DataView(await f.slice(start, start + len).arrayBuffer()); }

export async function readTiff(f: File): Promise<TiffInfo> {
  const head = await bytes(f, 0, 8);
  const bo = head.getUint16(0);
  if (bo !== 0x4949 && bo !== 0x4d4d) throw new Error("This is not a TIFF file.");
  const le = bo === 0x4949;
  const magic = head.getUint16(2, le);
  if (magic === 43) throw new Error("BigTIFF files are not supported yet. Please save the image as a normal GeoTIFF.");
  if (magic !== 42) throw new Error("This is not a TIFF file.");
  const ifd = head.getUint32(4, le);
  const n = (await bytes(f, ifd, 2)).getUint16(0, le);
  const dir = await bytes(f, ifd + 2, n * 12);

  // read the value(s) of one tag as numbers
  const tags = new Map<number, { type: number; count: number; at: number }>();
  for (let i = 0; i < n; i++) tags.set(dir.getUint16(i * 12, le), { type: dir.getUint16(i * 12 + 2, le), count: dir.getUint32(i * 12 + 4, le), at: i * 12 + 8 });
  const values = async (tag: number): Promise<number[] | null> => {
    const t = tags.get(tag); if (!t) return null;
    const size = (SIZES[t.type] ?? 1) * t.count;
    const view = size <= 4 ? new DataView(dir.buffer, dir.byteOffset + t.at, 4) : await bytes(f, dir.getUint32(t.at, le), size);
    const out: number[] = [];
    for (let i = 0; i < t.count; i++) {
      if (t.type === 3) out.push(view.getUint16(i * 2, le));
      else if (t.type === 4) out.push(view.getUint32(i * 4, le));
      else if (t.type === 12) out.push(view.getFloat64(i * 8, le));
      else if (t.type === 11) out.push(view.getFloat32(i * 4, le));
      else out.push(view.getUint8(i));
    }
    return out;
  };

  const width = (await values(256))?.[0] ?? 0, height = (await values(257))?.[0] ?? 0;
  const bands = (await values(277))?.[0] ?? 1;
  const scale = await values(33550), tie = await values(33922), matrix = await values(34264), keys = await values(34735);
  let epsg: number | null = null;
  if (keys) for (let i = 4; i + 3 < keys.length; i += 4) if ((keys[i] === 3072 || keys[i] === 2048) && keys[i + 1] === 0) epsg = keys[i + 3];
  // pixel (col, row) -> map x, y: from tie point + pixel size, or from the 4×4 transformation matrix
  let px: ((c: number, r: number) => [number, number]) | null = null;
  if (scale && tie) px = (c, r) => [tie[3] + (c - tie[0]) * scale[0], tie[4] - (r - tie[1]) * scale[1]];
  else if (matrix && matrix.length >= 8) px = (c, r) => [matrix[0] * c + matrix[1] * r + matrix[3], matrix[4] * c + matrix[5] * r + matrix[7]];
  if (!px || epsg === null) return { width, height, bands, epsg, bbox: null };

  const corners = [px(0, 0), px(width, 0), px(0, height), px(width, height)];
  const toDeg = (x: number, y: number): [number, number] | null => {
    if (epsg === 4326) return [x, y];
    if (epsg === 3857) return [(x / 6378137) * (180 / Math.PI), (2 * Math.atan(Math.exp(y / 6378137)) - Math.PI / 2) * (180 / Math.PI)];
    if (epsg! >= 32601 && epsg! <= 32660) return utmToDeg(x, y, epsg! - 32600);
    return null;
  };
  const pts = corners.map(([x, y]) => toDeg(x, y));
  if (pts.some((p) => !p)) return { width, height, bands, epsg, bbox: null };
  const lons = pts.map((p) => p![0]), lats = pts.map((p) => p![1]);
  const r = (v: number) => +v.toFixed(5);
  return { width, height, bands, epsg, bbox: [r(Math.min(...lons)), r(Math.min(...lats)), r(Math.max(...lons)), r(Math.max(...lats))] };
}

/** UTM (WGS 84, northern half) to [longitude, latitude]. Standard series formula, accurate to well under a metre. */
function utmToDeg(e: number, nn: number, zone: number): [number, number] {
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const x = e - 500000, mu = nn / k0 / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256));
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p = mu + (1.5 * e1 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) + ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu)
    + ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) + ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p);
  const N1 = a / Math.sqrt(1 - e2 * s * s), T1 = t * t, C1 = ep2 * c * c, R1 = (a * (1 - e2)) / (1 - e2 * s * s) ** 1.5, D = x / (N1 * k0);
  const lat = p - ((N1 * t) / R1) * (D ** 2 / 2 - ((5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * ep2) * D ** 4) / 24
    + ((61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * ep2 - 3 * C1 ** 2) * D ** 6) / 720);
  const lon = (D - ((1 + 2 * T1 + C1) * D ** 3) / 6 + ((5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * ep2 + 24 * T1 ** 2) * D ** 5) / 120) / c;
  return [(zone - 1) * 6 - 180 + 3 + (lon * 180) / Math.PI, (lat * 180) / Math.PI];
}
