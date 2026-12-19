// HRRR-Säulendatei (tools/fetch_hrrr.py) → Normalform für createColumn. Alles hier ist Modellanalyse, keine Messung.
// HRRR-Winde liegen im Lambert-Gitter. Drehung auf Erdkoordinaten nach der NOAA-Vorschrift für RAP/HRRR:
//   Winkel = sin(38,5°) · (λ − (−97,5°)),  u_Erde = cos·u + sin·v,  v_Erde = −sin·u + cos·v
const CONE = Math.sin((38.5 * Math.PI) / 180), LON0 = -97.5;

export function rotateGridWind(u, v, lonDeg) {
  const a = (CONE * (lonDeg - LON0) * Math.PI) / 180;
  return { u: Math.cos(a) * u + Math.sin(a) * v, v: -Math.sin(a) * u + Math.cos(a) * v };
}

export function columnFromHrrr(file, siteName) {
  const s = file.sites[siteName];
  if (!s) throw new Error(`Ort ${siteName} fehlt in ${file.source?.key}`);
  const levels = Object.keys(s.levels).map(Number).sort((a, b) => a - b).map((n) => {
    const L = s.levels[n], val = (k) => (L[k] ? L[k].v : null), sd = (k) => (L[k] ? L[k].sd3x3 : null);
    const w = rotateGridWind(val('u-component of wind'), val('v-component of wind'), s.grid_lon);
    return {
      h: val('Geopotential height'), p: val('Pressure'), T: val('Temperature'), q: val('Specific humidity'),
      u: w.u, v: w.v, hybridLevel: n,
      spread3x3: { T: sd('Temperature'), u: sd('u-component of wind'), v: sd('v-component of wind') },
    };
  });
  return {
    id: `hrrr-${siteName}-${file.valid_utc}`, kind: 'analysis', valid_utc: file.valid_utc,
    site: { name: siteName, lat: s.grid_lat, lon: s.grid_lon, elevation_gpm: s.surface_hgt?.v ?? null, surface_pressure: s.surface_pres?.v ?? null },
    source: { ...file.source, ranges: undefined, gridIndex: s.ji, product: 'NOAA HRRR wrfnatf00 (analysis), native hybrid levels' },
    levels,
  };
}
