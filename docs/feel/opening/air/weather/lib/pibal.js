// Pilotballon: ein kleiner Ballon steigt gleichmäßig und treibt mit dem Wind. Aus seiner Bahn folgt ein Windprofil
// mit Unsicherheit. Die Messung kennt nur die Bahn, nie die Säule dahinter.
import { WeatherSettings as K } from '../tuning.js';

/** Bahn eines Pilotballons im Windfeld. Rückgabe: [{t, x, h}] mit t ab Start in s. */
export function flyPibal(field, o = {}) {
  const { ascentRate, dt, top } = { ...K.pibal, ...o };
  const t0 = o.t0 ?? field.profile.t0 ?? 0;
  let x = o.x0 ?? 0, h = o.h0 ?? 2, t = 0;
  const track = [{ t, x, h }];
  const sub = Math.max(1, Math.round(dt / 1));
  while (h < top) {
    for (let i = 0; i < sub; i++) { // Mittelpunktsverfahren, der Ballon folgt dem Wind ohne Schlupf
      const s = dt / sub, a = field.wind(x, h, t0 + t);
      const b = field.wind(x + a.u * s / 2, h + (ascentRate + a.w) * s / 2, t0 + t + s / 2);
      x += b.u * s; h += (ascentRate + b.w) * s; t += s;
    }
    track.push({ t, x, h });
  }
  return track;
}

/** Fügt der Bahn Ablesefehler hinzu (normalverteilt, sigmaPos in m) – deterministisch über seed. */
export function observe(track, o = {}) {
  const sigma = o.sigmaPos ?? K.pibal.sigmaPos;
  let a = (o.seed ?? 1) >>> 0;
  const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
  return track.map((p) => ({ ...p, x: p.x + sigma * gauss() }));
}

/**
 * Windprofil aus der beobachteten Bahn. Der Beobachter nimmt die Steiggeschwindigkeit als bekannt an (Ein-Theodolit-Verfahren).
 * window (s): Ausgleichsgerade über ein gleitendes Zeitfenster. Längeres Fenster = weniger Rauschen, gröbere Höhenauflösung.
 * sigmaU: Standardfehler der Steigung aus dem Ablesefehler.  hLow/hHigh: Höhenfehler bei ±ascentRateError falscher Steigrate.
 * resolution: Höhe, über die das Fenster mittelt (m).
 */
export function inferWinds(track, o = {}) {
  const { sigmaPos, ascentRateError, ascentRate, window } = { ...K.pibal, ...o };
  const out = [], h0 = o.h0 ?? 2;
  for (let i = 0; i < track.length; i++) {
    let a = i, b = i;
    while (a > 0 && track[i].t - track[a - 1].t <= window / 2 + 1e-9) a--;
    while (b < track.length - 1 && track[b + 1].t - track[i].t <= window / 2 + 1e-9) b++;
    if (b - a < 1) { if (b < track.length - 1) b++; else a--; }
    let st = 0, sx = 0; const n = b - a + 1;
    for (let k = a; k <= b; k++) { st += track[k].t; sx += track[k].x; }
    st /= n; sx /= n;
    let num = 0, den = 0;
    for (let k = a; k <= b; k++) { num += (track[k].t - st) * (track[k].x - sx); den += (track[k].t - st) ** 2; }
    const tm = st, h = h0 + ascentRate * tm;
    out.push({ t: tm, h, hLow: h0 + ascentRate * (1 - ascentRateError) * tm, hHigh: h0 + ascentRate * (1 + ascentRateError) * tm,
      u: num / den, sigmaU: sigmaPos / Math.sqrt(den), resolution: ascentRate * (track[b].t - track[a].t) });
  }
  return out.filter((p, i) => i === 0 || p.h > out[i - 1].h);
}

/** Windschätzung in der Höhe h aus einem abgeleiteten Profil; null oberhalb der Beobachtung. */
export function estimateAt(profile, h) {
  if (!profile.length || h > profile[profile.length - 1].h) return null;
  if (h <= profile[0].h) return profile[0].u * Math.min(1, h / Math.max(profile[0].h, 1e-6));
  for (let i = 1; i < profile.length; i++) if (h <= profile[i].h) {
    const f = (h - profile[i - 1].h) / (profile[i].h - profile[i - 1].h);
    return profile[i - 1].u + (profile[i].u - profile[i - 1].u) * f;
  }
  return null;
}
