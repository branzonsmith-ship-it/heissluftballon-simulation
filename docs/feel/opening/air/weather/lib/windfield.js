// Windfeld aus echten Luftsäulen. Gleiche Schnittstelle wie wind/index.js:
//   createWindField(profile) → { wind(x, h, t) → {u, w}, layers(t, x), terrainAt(x), profile, sample(x, h, t), columns }
// x, h in m (h über dem Startplatz), t in s seit Mitternacht Ortszeit, u entlang +x, w nach oben, m/s.
// Kein innerer Zustand: gleiche Säulen, gleicher Seed, gleiche Eingabe → gleiche Ausgabe.
//
// profile: { id, seed, axisDeg, columns: [{ t, record }], terrain?: [[x, h], …], t0?, turbulence?: {…}, surface?: {…} }
// Herkunft je Anteil:  mittlerer Wind = Quelle der Säule (Messung/Analyse), linear zwischen Niveaus und Zeiten interpoliert;
//                      unter dem untersten Niveau = logarithmisches Wandgesetz (modelliert);
//                      Böen = prozedurale Näherung, deren Stärke aus Scherung und Schichtung der Säule folgt.
import { createColumn } from './column.js';
import * as th from './thermo.js';
import { WeatherSettings as K } from '../tuning.js';

const STEP = 5; // m, Raster der Vortabelle über Grund

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lerp = (a, b, f) => a + (b - a) * f;

function terrainAt(terrain, x) {
  if (!terrain || terrain.length === 0) return 0;
  if (x <= terrain[0][0]) return terrain[0][1];
  for (let i = 1; i < terrain.length; i++) if (x <= terrain[i][0]) {
    const [x0, h0] = terrain[i - 1], [x1, h1] = terrain[i];
    return lerp(h0, h1, (x - x0) / (x1 - x0));
  }
  return terrain[terrain.length - 1][1];
}

function tabulate(record, axisDeg, T, S) {
  const col = createColumn(record, K.column);
  const groundH = record.site.elevation_gpm ?? col.anchors[0].h;
  const topAgl = col.anchors[col.anchors.length - 1].h - groundH;
  const n = Math.floor(topAgl / STEP) + 1;
  const tab = { along: new Float64Array(n), cross: new Float64Array(n), T: new Float64Array(n), p: new Float64Array(n), rho: new Float64Array(n), q: new Float64Array(n), sigma: new Float64Array(n), n, topAgl: (n - 1) * STEP };
  const firstAgl = Math.max(S.lowestTrusted, col.anchors.find((l) => Number.isFinite(l.u)).h - groundH);
  for (let i = 0; i < n; i++) {
    const agl = i * STEP, zq = Math.max(agl, firstAgl);
    const s = col.sampleGeopotential(groundH + zq);
    let a = th.alongAxis(s.u ?? 0, s.v ?? 0, axisDeg);
    if (agl < firstAgl) { // Wandgesetz: Richtung bleibt, Betrag fällt logarithmisch auf null
      const k = Math.log((agl + S.z0) / S.z0) / Math.log((firstAgl + S.z0) / S.z0);
      a = { along: a.along * k, cross: a.cross * k };
    }
    tab.along[i] = a.along; tab.cross[i] = a.cross;
    const sT = col.sampleGeopotential(groundH + Math.max(agl, col.anchors[0].h - groundH));
    tab.T[i] = sT.T; tab.p[i] = sT.p; tab.rho[i] = sT.rho; tab.q[i] = sT.q ?? 0;
    // Turbulenzstärke aus lokalem Schergradienten und Richardson-Zahl (Mischungsweg nach Blackadar).
    const st = col.stability(th.geometricFromGeopotential(groundH + Math.max(agl, 25), col.lat), 40);
    let sigma = T.sigmaMin;
    if (st && st.shear != null) {
      const l = (0.4 * Math.max(agl, 1)) / (1 + (0.4 * Math.max(agl, 1)) / T.mixLength);
      // Stabilitätsfunktion mit langem Ausläufer (Louis 1979): fm = 1/(1+b·Ri)² stabil, √(1−16·Ri) labil. u* ≈ l·S·√fm, σ_u ≈ c·u*.
      const fm = st.Ri >= 0 ? 1 / (1 + T.stabB * st.Ri) ** 2 : Math.sqrt(1 - 16 * Math.max(st.Ri, -5));
      sigma = T.cSigma * l * st.shear * Math.sqrt(fm);
    }
    tab.sigma[i] = Math.min(T.sigmaMax, Math.max(T.sigmaMin, sigma)) * Math.min(1, agl / T.wallHeight);
  }
  return { col, groundH, tab };
}

function read(tab, name, agl) {
  const f = Math.min(Math.max(agl, 0), tab.topAgl) / STEP, i = Math.min(Math.floor(f), tab.n - 2);
  return lerp(tab[name][i], tab[name][i + 1], f - i);
}

export function createWindField(profile) {
  if (!profile || !Array.isArray(profile.columns) || profile.columns.length === 0) throw new Error('Ungültiges Windprofil: columns fehlt');
  const axis = profile.axisDeg ?? K.site.axisDeg;
  const T = { ...K.turbulence, ...(profile.turbulence || {}) }, S = { ...K.surface, ...(profile.surface || {}) };
  const cols = profile.columns.slice().sort((a, b) => a.t - b.t).map((c) => ({ t: c.t, ...tabulate(c.record, axis, T, S) }));
  const terrain = profile.terrain || null;
  const topAgl = Math.min(...cols.map((c) => c.tab.topAgl));

  // Zufallsmoden einer Stromfunktion: u' = ∂Ψ/∂z, w' = −∂Ψ/∂x → das Böenfeld ist in der Bildebene exakt divergenzfrei.
  const r = rng((profile.seed ?? 1) * 2654435761);
  const modes = [];
  let norm = 0;
  for (let n = 0; n < T.modes; n++) {
    const k = (2 * Math.PI / T.lMax) * Math.pow(T.lMax / T.lMin, n / Math.max(1, T.modes - 1));
    const b = Math.pow(k, -1 / 3); // b² ∝ k^(−2/3): Kolmogorow-Spektrum bei logarithmisch verteilten Wellenzahlen
    const m = (r() < 0.5 ? -1 : 1) * T.aspect * k * (0.7 + 0.6 * r());
    modes.push({ k, m, b, phase: 2 * Math.PI * r(), omega: T.decorrelation * k * 0.3 });
    norm += (b * b) / 2;
  }
  for (const m of modes) m.b /= Math.sqrt(norm);
  let uc = 0; { const c = cols[0].tab; let s = 0, cnt = 0; for (let z = 20; z <= Math.min(300, c.topAgl); z += 20) { s += read(c, 'along', z); cnt++; } uc = cnt ? s / cnt : 0; }

  function at(t) { // zeitliche Klammer
    if (cols.length === 1 || t <= cols[0].t) return [cols[0], cols[0], 0, t >= cols[0].t - 1e-9 || cols.length === 1];
    for (let i = 1; i < cols.length; i++) if (t <= cols[i].t) return [cols[i - 1], cols[i], (t - cols[i - 1].t) / (cols[i].t - cols[i - 1].t), true];
    return [cols[cols.length - 1], cols[cols.length - 1], 0, false];
  }
  const val = (a, b, f, name, agl) => (f === 0 ? read(a.tab, name, agl) : lerp(read(a.tab, name, agl), read(b.tab, name, agl), f));

  function gust(x, agl, t, sigma, dSigma) {
    let su = 0, sw = 0, sc = 0;
    for (const m of modes) {
      const ph = m.k * (x - uc * t) + m.m * agl + m.phase - m.omega * t, s = Math.sin(ph);
      su -= m.b * s; sw += (m.b * m.k / m.m) * s; sc += (m.b / m.m) * Math.cos(ph);
    }
    return { u: sigma * su + dSigma * sc, w: sigma * sw };
  }

  function sample(x, h, t = (profile.t0 ?? cols[0].t)) {
    const ground = terrainAt(terrain, x), agl = h - ground;
    const [a, b, f, inTime] = at(t);
    const z = Math.max(agl, 0);
    const along = val(a, b, f, 'along', z), cross = val(a, b, f, 'cross', z);
    let g = { u: 0, w: 0 }, sigma = 0;
    if (T.enabled) {
      sigma = val(a, b, f, 'sigma', z);
      // exakte Ableitung der stückweise linearen Tabelle im aktuellen Abschnitt, damit ∂u'/∂x + ∂w'/∂z = 0 gilt
      const z0 = Math.min(Math.floor(z / STEP) * STEP, topAgl - STEP);
      const dS = (val(a, b, f, 'sigma', z0 + STEP) - val(a, b, f, 'sigma', z0)) / STEP;
      g = gust(x, z, t, sigma, dS);
    }
    const inHeight = agl >= -0.5 && agl <= topAgl;
    return {
      u: agl <= 0 ? 0 : along + g.u, w: agl <= 0 ? 0 : g.w,
      mean: { along, cross }, gust: g, sigma, agl,
      T: val(a, b, f, 'T', z), p: val(a, b, f, 'p', z), rho: val(a, b, f, 'rho', z), q: val(a, b, f, 'q', z),
      support: inHeight && inTime,
      kind: { mean: inHeight && inTime ? (f === 0 ? a.col.anchorKind + '+interpolated' : 'interpolated') : 'missing', gust: 'procedural', nearGround: agl < S.lowestTrusted ? 'modelled' : null },
    };
  }

  function wind(x, h, t) { const s = sample(x, h, t); return { u: s.u, w: s.w }; }

  /** Wenige klare Schichten für windLayers des Spiels. Mittelwerte der Säule, keine Böen. */
  function layers(t = (profile.t0 ?? cols[0].t), x = 0) {
    const L = K.layers, [a, b, f] = at(t), out = [];
    let from = 0, sum = 0, cnt = 0, sig = 0;
    const top = Math.min(L.top, topAgl);
    for (let z = L.step / 2; z <= top; z += L.step) {
      const u = val(a, b, f, 'along', z);
      if (cnt > 0 && z - from >= L.minThickness && (Math.abs(u - sum / cnt) > L.split || Math.sign(u) !== Math.sign(sum / cnt) && Math.abs(u) > 0.3)) {
        out.push({ id: `z${Math.round(from)}`, label: `${Math.round(from)} bis ${Math.round(z - L.step / 2)} m`, from: out.length ? from : -100, to: z - L.step / 2, speed: sum / cnt, dir: null, gust: sig / cnt, followTerrain: true, slopeFlow: false });
        from = z - L.step / 2; sum = 0; cnt = 0; sig = 0;
      }
      sum += u; cnt++; sig += val(a, b, f, 'sigma', z);
    }
    out.push({ id: `z${Math.round(from)}`, label: `über ${Math.round(from)} m`, from: out.length ? from : -100, to: null, speed: sum / cnt, dir: null, gust: sig / cnt, followTerrain: true, slopeFlow: false });
    return out;
  }

  return { wind, sample, layers, terrainAt: (x) => terrainAt(terrain, x), profile, columns: cols.map((c) => c.col), topAgl, advection: uc };
}
