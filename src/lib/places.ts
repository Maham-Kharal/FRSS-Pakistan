/**
 * Places for the search box on "Analyse an area" (approximate centres).
 *  - study = true: inside our study area (Abbottabad, Mansehra, Swat) – our model is trained and tested here.
 *  - study = false: other places in northern Pakistan – "new areas", analysed with a trust label (roadmap W4).
 * The user can also type coordinates, e.g. "35.30, 75.63".
 * Kept inside the website, so searching does not send anything to an outside service.
 * The real backend can replace this with a full place-name search later.
 */
export interface Place { name: string; region: string; lat: number; lon: number; study: boolean }

/** Northern Pakistan, where analysis is offered: [west, south, east, north] (north KP, Gilgit-Baltistan, Azad Kashmir, Murree hills). */
export const NORTH: [number, number, number, number] = [71.0, 33.5, 77.9, 37.1];

const S = (name: string, region: string, lat: number, lon: number): Place => ({ name, region, lat, lon, study: true });
const N = (name: string, region: string, lat: number, lon: number): Place => ({ name, region, lat, lon, study: false });

export const PLACES: Place[] = [
  // Study area
  S("Abbottabad city", "Abbottabad", 34.15, 73.22), S("Nathia Gali", "Abbottabad (Galiyat)", 34.07, 73.38),
  S("Ayubia National Park", "Abbottabad (Galiyat)", 34.06, 73.40), S("Thandiani", "Abbottabad", 34.23, 73.36),
  S("Havelian", "Abbottabad", 34.05, 73.16),
  S("Mansehra city", "Mansehra", 34.33, 73.20), S("Balakot", "Mansehra", 34.55, 73.35),
  S("Shogran", "Mansehra (Kaghan valley)", 34.64, 73.47), S("Kaghan", "Mansehra (Kaghan valley)", 34.78, 73.53),
  S("Naran", "Mansehra (Kaghan valley)", 34.91, 73.65), S("Oghi", "Mansehra", 34.50, 73.00),
  S("Mingora", "Swat", 34.78, 72.36), S("Malam Jabba", "Swat", 34.80, 72.57), S("Matta", "Swat", 34.94, 72.43),
  S("Madyan", "Swat", 35.14, 72.54), S("Bahrain", "Swat", 35.21, 72.55), S("Kalam", "Swat", 35.49, 72.58),
  // New areas: Khyber Pakhtunkhwa (north)
  N("Battagram", "Khyber Pakhtunkhwa", 34.68, 73.02), N("Alpuri (Shangla)", "Khyber Pakhtunkhwa", 34.90, 72.65),
  N("Besham", "Khyber Pakhtunkhwa (Shangla)", 34.93, 72.88), N("Dasu", "Khyber Pakhtunkhwa (Kohistan)", 35.29, 73.29),
  N("Daggar (Buner)", "Khyber Pakhtunkhwa", 34.50, 72.48), N("Dir", "Khyber Pakhtunkhwa (Upper Dir)", 35.21, 71.88),
  N("Kumrat valley", "Khyber Pakhtunkhwa (Upper Dir)", 35.53, 72.22), N("Chitral", "Khyber Pakhtunkhwa", 35.85, 71.79),
  N("Haripur", "Khyber Pakhtunkhwa", 33.99, 72.93),
  // New areas: Punjab hills, Azad Kashmir
  N("Murree", "Punjab (Murree hills)", 33.91, 73.39), N("Muzaffarabad", "Azad Kashmir", 34.37, 73.47),
  N("Sharda (Neelum valley)", "Azad Kashmir", 34.79, 74.19), N("Kel (Neelum valley)", "Azad Kashmir", 34.82, 74.35),
  N("Rawalakot", "Azad Kashmir", 33.86, 73.76), N("Bagh", "Azad Kashmir", 33.98, 73.78),
  // New areas: Gilgit-Baltistan
  N("Gilgit", "Gilgit-Baltistan", 35.92, 74.31), N("Karimabad (Hunza)", "Gilgit-Baltistan", 36.32, 74.67),
  N("Skardu", "Gilgit-Baltistan", 35.30, 75.63), N("Astore", "Gilgit-Baltistan", 35.37, 74.86),
  N("Fairy Meadows", "Gilgit-Baltistan", 35.39, 74.58), N("Chilas", "Gilgit-Baltistan (Diamer)", 35.42, 74.10),
  N("Gahkuch (Ghizer)", "Gilgit-Baltistan", 36.17, 73.77),
];

/** A box of about size × size km around a point: [west, south, east, north]. */
export function boxAround(lat: number, lon: number, sizeKm = 10): [number, number, number, number] {
  const dLat = sizeKm / 2 / 110.57, dLon = sizeKm / 2 / (111.32 * Math.cos((lat * Math.PI) / 180));
  return [+(lon - dLon).toFixed(5), +(lat - dLat).toFixed(5), +(lon + dLon).toFixed(5), +(lat + dLat).toFixed(5)];
}

export const inNorth = (lat: number, lon: number) => lon >= NORTH[0] && lon <= NORTH[2] && lat >= NORTH[1] && lat <= NORTH[3];

/** "35.30, 75.63" or "35.30 75.63" (latitude first) → a place, or null. */
export function parseCoords(q: string): Place | null {
  const m = q.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = +m[1], lon = +m[2];
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { name: `Point ${lat.toFixed(3)}, ${lon.toFixed(3)}`, region: inNorth(lat, lon) ? "typed coordinates" : "outside northern Pakistan", lat, lon, study: false };
}

export function searchPlaces(q: string): Place[] {
  const c = parseCoords(q); if (c) return [c];
  const t = q.trim().toLowerCase();
  if (t.length < 2) return [];
  return PLACES.filter((p) => p.name.toLowerCase().includes(t) || p.region.toLowerCase().includes(t)).slice(0, 8);
}
