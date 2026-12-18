// Importer: echte Winddaten von Open-Meteo (Wind je Druckfläche, stündlich) → dasselbe Profilformat
// wie die handgebauten JSON-Dateien. Die Umrechnung ist rein und ohne Netz testbar; nur
// importProfile() greift aufs Netz zu und fällt ohne Netz auf das mitgelieferte Profil zurück.

export const PRESSURE_LEVELS = [1000, 975, 950, 925, 900, 850, 800, 700];
export const SURFACE_HEIGHTS = [10, 80, 120, 180];

/** URL für einen Tag an einem Ort. Vergangene Tage: historical-forecast-api, sonst api. */
export function buildOpenMeteoUrl({ lat, lon, date, levels = PRESSURE_LEVELS, base } = {}) {
  if (typeof lat !== 'number' || typeof lon !== 'number') throw new Error('lat/lon nötig');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new Error('date als JJJJ-MM-TT nötig');
  const vars = [];
  for (const z of SURFACE_HEIGHTS) vars.push(`wind_speed_${z}m`, `wind_direction_${z}m`);
  for (const p of levels) vars.push(`wind_speed_${p}hPa`, `wind_direction_${p}hPa`, `geopotential_height_${p}hPa`);
  const host = base || 'https://historical-forecast-api.open-meteo.com/v1/forecast';
  const q = new URLSearchParams({
    latitude: String(lat), longitude: String(lon), start_date: date, end_date: date,
    hourly: vars.join(','), wind_speed_unit: 'ms', timezone: 'auto',
  });
  return `${host}?${q}`;
}

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

// Mittlere Richtung über Vektoren (350° und 10° ergeben 0°, nicht 180°).
function meanDir(dirs) {
  let sx = 0, sy = 0;
  for (const d of dirs) { sx += Math.sin(d * Math.PI / 180); sy += Math.cos(d * Math.PI / 180); }
  return (Math.atan2(sx, sy) * 180 / Math.PI + 360) % 360;
}

/**
 * Open-Meteo-Antwort → Profil.
 * opts: { id, name, axisDeg (Kompassrichtung, in die +x zeigt), maxHeight (m über Grund), seed, everyHours }
 */
export function convertOpenMeteo(data, opts = {}) {
  const H = data && data.hourly;
  if (!H || !Array.isArray(H.time) || H.time.length === 0) throw new Error('Open-Meteo: hourly.time fehlt');
  const elevation = typeof data.elevation === 'number' ? data.elevation : 0;
  const maxHeight = opts.maxHeight ?? 1500;
  const every = opts.everyHours ?? 2;
  const n = H.time.length;

  // 1) Messhöhen sammeln: feste Höhen über Grund + Druckflächen (Geopotential − Geländehöhe).
  const sources = [];
  for (const z of SURFACE_HEIGHTS) {
    const s = H[`wind_speed_${z}m`], d = H[`wind_direction_${z}m`];
    if (s && d) sources.push({ height: z, speed: s, dir: d });
  }
  for (const key of Object.keys(H)) {
    const m = /^geopotential_height_(\d+)hPa$/.exec(key);
    if (!m) continue;
    const s = H[`wind_speed_${m[1]}hPa`], d = H[`wind_direction_${m[1]}hPa`];
    const zs = H[key].filter((v) => typeof v === 'number');
    if (!s || !d || zs.length === 0) continue;
    const agl = mean(zs) - elevation;
    if (agl < 200 || agl > maxHeight * 1.6) continue; // unter Grund / viel zu hoch: weglassen
    sources.push({ height: agl, speed: s, dir: d });
  }
  if (sources.length === 0) throw new Error('Open-Meteo: keine Winddaten in der Antwort');
  sources.sort((a, b) => a.height - b.height);

  // 2) Schichtgrenzen in die Mitte zwischen zwei Messhöhen legen.
  const layers = sources.map((src, i) => {
    const from = i === 0 ? -100 : (sources[i - 1].height + src.height) / 2;
    const to = i === sources.length - 1 ? null : (src.height + sources[i + 1].height) / 2;
    const keys = [];
    for (let k = 0; k < n; k += every) {
      const sp = src.speed[k], di = src.dir[k];
      if (typeof sp !== 'number' || typeof di !== 'number') continue;
      const hour = Number(H.time[k].slice(11, 13)) + Number(H.time[k].slice(14, 16) || 0) / 60;
      // Böigkeit: wie stark die Stunde von ihren Nachbarn abweicht, mindestens 10 % vom Wind.
      const near = [src.speed[k - 1], sp, src.speed[k + 1]].filter((v) => typeof v === 'number');
      const gust = Math.max(0.1 * sp, Math.max(...near) - Math.min(...near));
      keys.push({ t: hour, speed: round(sp), dir: Math.round(di), gust: round(Math.min(gust, 3)) });
    }
    const speeds = keys.map((k) => k.speed), dirs = keys.map((k) => k.dir);
    return {
      id: `z${Math.round(src.height)}`, label: `um ${Math.round(src.height)} m`,
      from: Math.round(from), to: to == null ? null : Math.round(to),
      speed: round(mean(speeds)), dir: Math.round(meanDir(dirs)), gust: round(mean(keys.map((k) => k.gust))), keys,
    };
  }).filter((l) => l.keys.length > 0);

  // 3) Nachbarschichten zusammenlegen, die praktisch gleich wehen – das Spiel braucht wenige, klare Schichten.
  const merged = [];
  for (const l of layers) {
    const prev = merged[merged.length - 1];
    if (prev && similar(prev, l)) { prev.to = l.to; prev.label = `${prev.label.split(' bis ')[0]} bis ${l.label.replace('um ', '')}`; }
    else merged.push({ ...l });
  }
  merged.forEach((l, i) => { if (i > 0) l.from = merged[i - 1].to; });
  if (merged.length) merged[merged.length - 1].to = null;

  return {
    id: opts.id ?? `openmeteo-${data.latitude}-${data.longitude}-${H.time[0].slice(0, 10)}`,
    name: opts.name ?? `Open-Meteo ${H.time[0].slice(0, 10)}`,
    source: 'open-meteo', date: H.time[0].slice(0, 10),
    lat: data.latitude, lon: data.longitude, elevation,
    axisDeg: opts.axisDeg ?? 90, seed: opts.seed ?? 1, t0: opts.t0 ?? 7, blend: opts.blend ?? 30,
    layers: merged, vertical: [],
  };
}

const round = (v) => Math.round(v * 10) / 10;

function similar(a, b) {
  if (a.keys.length !== b.keys.length) return false;
  for (let i = 0; i < a.keys.length; i++) {
    const ka = a.keys[i], kb = b.keys[i];
    let dd = Math.abs(ka.dir - kb.dir); if (dd > 180) dd = 360 - dd;
    const calm = ka.speed < 1 && kb.speed < 1;
    if (Math.abs(ka.speed - kb.speed) > 1.2 || (!calm && dd > 25)) return false;
  }
  return true;
}

/**
 * Lädt echte Daten und wandelt sie um. Ohne Netz (oder bei Fehler) kommt `fallback` zurück –
 * ein Profilobjekt oder eine Funktion, die eines liefert – markiert mit `fallback: true`.
 */
export async function importProfile({ lat, lon, date, fallback, fetchImpl, timeoutMs = 8000, ...opts } = {}) {
  const f = fetchImpl || globalThis.fetch;
  try {
    if (!f) throw new Error('kein fetch verfügbar');
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
    let res;
    try { res = await f(buildOpenMeteoUrl({ lat, lon, date, base: opts.base }), ctl ? { signal: ctl.signal } : undefined); }
    finally { if (timer) clearTimeout(timer); }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return convertOpenMeteo(await res.json(), opts);
  } catch (error) {
    if (fallback == null) throw error;
    const p = typeof fallback === 'function' ? await fallback() : fallback;
    return { ...p, fallback: true, fallbackReason: String(error && error.message || error) };
  }
}
