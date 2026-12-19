// Eine Luftsäule aus Stützniveaus. Die Originalniveaus bleiben Anker; alles dazwischen ist gekennzeichnet.
//   createColumn(record, options) → { sample(z), anchors, bottom, top, hydrostaticCheck(), stability(z) }
// record: { id, kind: 'radiosonde' | 'analysis' | 'standard', site: {lat, lon, elevation_gpm}, valid_utc, source,
//           levels: [{ h (geopotentielle m ü. M.), p (Pa), T (K), q (kg/kg), u, v (m/s, Ost/Nord), … }] }  null = fehlt
// sample(z): z = GEOMETRISCHE Höhe über Meer. Jede Größe trägt in .kind eine von
//   'measured' | 'analysis' (Stützwert der Quelle) · 'interpolated' · 'modelled' (physikalisch abgeleitet) · 'missing'.
import * as th from './thermo.js';

const FIELDS = ['T', 'q', 'u', 'v'];

export function createColumn(record, options = {}) {
  const lat = record.site?.lat ?? 45;
  const maxGap = { T: options.maxTempGap ?? 2000, q: options.maxTempGap ?? 2000, u: options.maxWindGap ?? 1200, v: options.maxWindGap ?? 1200 };
  const anchorKind = record.kind === 'radiosonde' ? 'measured' : record.kind === 'analysis' ? 'analysis' : 'modelled';
  const levels = record.levels.filter((l) => Number.isFinite(l.h)).slice().sort((a, b) => a.h - b.h);
  if (levels.length < 2) throw new Error('Säule braucht mindestens zwei Niveaus mit Höhe');
  for (let i = 1; i < levels.length; i++) if (!(levels[i].h > levels[i - 1].h)) throw new Error(`Höhe nicht streng steigend bei Niveau ${i}`);
  const H = levels.map((l) => l.h);
  const has = (l, f) => Number.isFinite(l[f]);
  const index = Object.fromEntries([...FIELDS, 'p'].map((f) => [f, levels.map((l, i) => (has(l, f) ? i : -1)).filter((i) => i >= 0)]));
  const bottomH = H[0], topH = H[H.length - 1];

  function bracket(list, h) { // größter Index ≤ h und kleinster ≥ h innerhalb der Niveaus, die das Feld besitzen
    let lo = -1, hi = -1;
    for (const i of list) { if (H[i] <= h) lo = i; if (H[i] >= h && hi < 0) hi = i; }
    return [lo, hi];
  }
  function field(f, h) {
    const [lo, hi] = bracket(index[f], h);
    if (lo < 0 || hi < 0) return { value: null, kind: 'missing' };
    if (lo === hi) return { value: levels[lo][f], kind: levels[lo].kind?.[f] ?? anchorKind };
    if (H[hi] - H[lo] > maxGap[f]) return { value: null, kind: 'missing' };
    const w = (h - H[lo]) / (H[hi] - H[lo]);
    return { value: levels[lo][f] + (levels[hi][f] - levels[lo][f]) * w, kind: 'interpolated' };
  }
  function pressure(h, Tv) {
    const [lo, hi] = bracket(index.p, h);
    if (lo >= 0 && lo === hi) return { value: levels[lo].p, kind: levels[lo].kind?.p ?? anchorKind };
    if (lo >= 0 && hi >= 0) { // zwischen zwei Druckniveaus: ln p linear in der geopotentiellen Höhe
      const w = (h - H[lo]) / (H[hi] - H[lo]);
      return { value: Math.exp(Math.log(levels[lo].p) + (Math.log(levels[hi].p) - Math.log(levels[lo].p)) * w), kind: 'interpolated' };
    }
    const i = lo >= 0 ? lo : hi; // nur eine Seite: hypsometrisch fortsetzen
    if (i < 0 || Tv == null) return { value: null, kind: 'missing' };
    const TvRef = Number.isFinite(levels[i].T) ? th.virtualTemperature(levels[i].T, levels[i].q ?? 0) : Tv;
    return { value: levels[i].p * Math.exp((-th.G0 * (h - H[i])) / (th.RD * 0.5 * (Tv + TvRef))), kind: 'modelled' };
  }

  /** z: geometrische Höhe über Meer in m. */
  function sample(z) {
    const h = th.geopotentialFromGeometric(z, lat);
    return sampleGeopotential(h, z);
  }
  function sampleGeopotential(h, z = th.geometricFromGeopotential(h, lat)) {
    const out = { z, h, support: h >= bottomH - (options.belowGroundTolerance ?? 0.5) && h <= topH, kind: {} };
    if (!out.support) {
      for (const f of [...FIELDS, 'p', 'rho', 'Tv', 'theta']) { out[f] = null; out.kind[f] = 'missing'; }
      return out;
    }
    const hc = Math.min(Math.max(h, bottomH), topH);
    for (const f of FIELDS) { const r = field(f, hc); out[f] = r.value; out.kind[f] = r.kind; }
    const qv = out.q ?? 0;
    out.Tv = out.T == null ? null : th.virtualTemperature(out.T, qv);
    out.kind.Tv = out.T == null ? 'missing' : 'modelled';
    const p = pressure(hc, out.Tv); out.p = p.value; out.kind.p = p.kind;
    const ok = out.p != null && out.T != null;
    out.rho = ok ? th.density(out.p, out.T, qv) : null; out.kind.rho = ok ? 'modelled' : 'missing';
    out.theta = ok ? th.potentialTemperature(out.T, out.p) : null; out.kind.theta = ok ? 'modelled' : 'missing';
    return out;
  }

  /** Vergleicht gemeldete Schichtdicken mit der hypsometrischen Gleichung. Rest in geopotentiellen Metern. */
  function hydrostaticCheck() {
    const rows = [];
    const list = index.p.filter((i) => has(levels[i], 'T'));
    for (let k = 1; k < list.length; k++) {
      const a = levels[list[k - 1]], b = levels[list[k]];
      const Tv = 0.5 * (th.virtualTemperature(a.T, a.q ?? 0) + th.virtualTemperature(b.T, b.q ?? 0));
      const model = th.hypsometricThickness(a.p, b.p, Tv);
      rows.push({ from: a.h, to: b.h, reported: b.h - a.h, hypsometric: model, residual: b.h - a.h - model });
    }
    return rows;
  }

  /** Schichtung und Scherung um die geometrische Höhe z (zentrale Differenz über dz). Abgeleitete Größen. */
  function stability(z, dz = 40) {
    const a = sample(z - dz / 2), b = sample(z + dz / 2);
    if (!a.support || !b.support || a.theta == null || b.theta == null) return null;
    const thv = (s) => s.theta * (1 + (1 / th.EPS - 1) * (s.q ?? 0));
    const N2 = (th.G0 / (0.5 * (thv(a) + thv(b)))) * ((thv(b) - thv(a)) / dz);
    const du = a.u == null || b.u == null ? null : (b.u - a.u) / dz, dv = a.v == null || b.v == null ? null : (b.v - a.v) / dz;
    const S2 = du == null ? null : du * du + dv * dv;
    return { N2, dTdz: (b.T - a.T) / dz, shear: S2 == null ? null : Math.sqrt(S2), Ri: S2 == null ? null : N2 / Math.max(S2, 1e-8) };
  }

  return {
    record, lat, anchors: levels, anchorKind,
    bottom: th.geometricFromGeopotential(bottomH, lat), top: th.geometricFromGeopotential(topH, lat),
    sample, sampleGeopotential, hydrostaticCheck, stability,
  };
}
