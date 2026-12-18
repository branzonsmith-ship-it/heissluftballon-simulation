// wind/ – Windfeld für die Seitenansicht. Reine Funktionen, kein DOM, läuft in Node und im Browser.
//
//   createWindField(profile) → { wind(x, h, t) → {u, w}, layers(t) }
//
// Einheiten: x, h in Metern (h über dem Startplatz), t in Sekunden seit Mitternacht Ortszeit,
// u (waagrecht, +x) und w (senkrecht, + nach oben) in m/s. Gleiche Eingabe + gleicher Seed = gleiche Ausgabe.

const DAY = 86400;
const RAD = Math.PI / 180;

// ---------- kleine, deterministische Helfer ----------

export function hash3(ix, iy, iz, seed) {
  let n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647) + Math.imul(seed | 0, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296; // 0..1
}

const fade = (f) => f * f * (3 - 2 * f);
const lerp = (a, b, f) => a + (b - a) * f;
export const smoothstep = (e0, e1, v) => (e0 === e1 ? (v < e0 ? 0 : 1) : fade(Math.min(1, Math.max(0, (v - e0) / (e1 - e0)))));

/** Glattes Werterauschen in 3D, Ergebnis −1..1. */
export function noise3(x, y, z, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = fade(x - ix), fy = fade(y - iy), fz = fade(z - iz);
  const c = (dx, dy, dz) => hash3(ix + dx, iy + dy, iz + dz, seed);
  const x00 = lerp(c(0, 0, 0), c(1, 0, 0), fx), x10 = lerp(c(0, 1, 0), c(1, 1, 0), fx);
  const x01 = lerp(c(0, 0, 1), c(1, 0, 1), fx), x11 = lerp(c(0, 1, 1), c(1, 1, 1), fx);
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz) * 2 - 1;
}

/** Windrichtung (Grad, „weht AUS“, meteorologisch) + Betrag → Anteil entlang der Bildachse (+x zeigt nach axisDeg). */
export function alongAxis(speed, dirFromDeg, axisDeg = 90) {
  return speed * Math.cos((dirFromDeg + 180 - axisDeg) * RAD);
}

/** Zyklische Stützstellen über den Tag: keys = [{t: Stunde 0..24, ...Zahlen}], linear interpoliert. */
export function sampleKeys(keys, hour, field, fallback) {
  if (!keys || keys.length === 0) return fallback;
  const ks = keys.filter((k) => typeof k[field] === 'number');
  if (ks.length === 0) return fallback;
  if (ks.length === 1) return ks[0][field];
  const hr = ((hour % 24) + 24) % 24;
  ks.sort((p, q) => p.t - q.t);
  let a = ks[ks.length - 1], b = ks[0];
  for (let i = 0; i < ks.length; i++) {
    if (ks[i].t > hr) { b = ks[i]; a = ks[(i + ks.length - 1) % ks.length]; break; }
  }
  let span = b.t - a.t; if (span <= 0) span += 24;
  let into = hr - a.t; if (into < 0) into += 24;
  return lerp(a[field], b[field], span === 0 ? 0 : Math.min(1, into / span));
}

/** Geländehöhe (m) an der Stelle x aus einer Polylinie [[x, h], …]; ohne Gelände 0. */
export function terrainAt(terrain, x) {
  if (!terrain || terrain.length === 0) return 0;
  if (x <= terrain[0][0]) return terrain[0][1];
  for (let i = 1; i < terrain.length; i++) {
    if (x <= terrain[i][0]) {
      const [x0, h0] = terrain[i - 1], [x1, h1] = terrain[i];
      return lerp(h0, h1, (x - x0) / (x1 - x0));
    }
  }
  return terrain[terrain.length - 1][1];
}

function slopeAt(terrain, x) {
  const d = 150; // breit gemittelt, damit der Hangwind an Knicken nicht springt
  return (terrainAt(terrain, x + d) - terrainAt(terrain, x - d)) / (2 * d);
}

// ---------- Profil prüfen ----------

export function validateProfile(p) {
  const err = [];
  if (!p || typeof p !== 'object') return ['profile fehlt'];
  if (!Array.isArray(p.layers) || p.layers.length === 0) err.push('layers: mindestens eine Schicht nötig');
  else {
    p.layers.forEach((l, i) => {
      if (typeof l.from !== 'number') err.push(`layers[${i}].from fehlt`);
      if (l.to != null && !(l.to > l.from)) err.push(`layers[${i}].to muss größer als from sein`);
      if (typeof l.speed !== 'number' && !(l.keys && l.keys.length)) err.push(`layers[${i}]: speed oder keys nötig`);
      if (i > 0 && p.layers[i - 1].to != null && Math.abs(p.layers[i - 1].to - l.from) > 1e-6) err.push(`layers[${i}].from schließt nicht an layers[${i - 1}].to an`);
    });
  }
  return err;
}

// ---------- Windfeld ----------

export function createWindField(profile) {
  const errors = validateProfile(profile);
  if (errors.length) throw new Error('Ungültiges Windprofil: ' + errors.join('; '));
  const P = profile;
  const seed = P.seed | 0;
  const axis = P.axisDeg ?? 90;
  const blend = P.blend ?? 25;            // m, Dicke des Übergangs zwischen zwei Schichten
  const gustLen = P.gustLength ?? 260;    // m, Böen-Ballen waagrecht
  const gustHeight = P.gustHeight ?? 70;  // m, senkrecht
  const gustTime = P.gustTime ?? 45;      // s
  const terrain = P.terrain || null;

  // Mittlerer Wind einer Schicht zur Stunde hr (ohne Böen), entlang der Bildachse.
  function layerMean(l, hr, x) {
    const speed = sampleKeys(l.keys, hr, 'speed', l.speed ?? 0);
    const dir = sampleKeys(l.keys, hr, 'dir', l.dir);
    let u = dir == null ? speed : alongAxis(speed, dir, axis);
    let w = 0;
    if (l.slopeFlow && terrain) {
      // Hangwind: speed > 0 = Kaltluft fließt hangabwärts, speed < 0 = Hangaufwind am Nachmittag.
      const s = slopeAt(terrain, x);
      const steep = Math.max(-1, Math.min(1, s / (l.slopeRef ?? 0.12)));
      u = -steep * speed;
      w = u * s;
    }
    if (l.extent) {
      // Schicht gilt nur in einem x-Bereich (z. B. Seewind reicht nur ein Stück ins Land).
      const e = l.extent, f = e.fade ?? 300;
      const x0 = sampleKeys(l.keys, hr, 'x0', e.x0 ?? -Infinity), x1 = sampleKeys(l.keys, hr, 'x1', e.x1 ?? Infinity);
      let k = 1;
      if (Number.isFinite(x0)) k *= smoothstep(x0 - f / 2, x0 + f / 2, x);
      if (Number.isFinite(x1)) k *= 1 - smoothstep(x1 - f / 2, x1 + f / 2, x);
      u *= k; w *= k;
    }
    return { u, w, speed, dir };
  }

  function gustOf(l, hr) { return sampleKeys(l.keys, hr, 'gust', l.gust ?? 0); }

  function wind(x, h, t = (P.t0 ?? 6) * 3600) {
    const hr = (((t % DAY) + DAY) % DAY) / 3600;
    const ground = terrainAt(terrain, x);
    let u = 0, w = 0, gust = 0, wsum = 0;
    const L = P.layers;
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      const rel = l.followTerrain ? h - ground : h;
      const lo = i === 0 ? 1 : smoothstep(l.from - blend / 2, l.from + blend / 2, rel);
      const hi = l.to == null || i === L.length - 1 ? 1 : 1 - smoothstep(l.to - blend / 2, l.to + blend / 2, rel);
      const k = lo * hi;
      if (k <= 0) continue;
      const m = layerMean(l, hr, x);
      u += m.u * k; w += m.w * k; gust += gustOf(l, hr) * k; wsum += k;
    }
    if (wsum > 0) { u /= wsum; w /= wsum; gust /= wsum; }

    // Böen: glattes Rauschen in Raum und Zeit.
    if (gust > 0) {
      u += gust * noise3(x / gustLen, h / gustHeight, t / gustTime, seed);
      w += gust * 0.35 * noise3(x / gustLen + 31.7, h / gustHeight, t / gustTime, seed + 7);
    }

    // Senkrechte Strukturen: Thermikschläuche, Fallwinde, Konvergenz an einer Front.
    for (const v of P.vertical || []) {
      const vx = sampleKeys(v.keys, hr, 'x', v.x ?? 0);
      const vw = sampleKeys(v.keys, hr, 'w', v.w ?? 0);
      if (vw === 0) continue;
      const r = v.radius ?? 120;
      const dx = (x - vx) / r;
      if (Math.abs(dx) > 3) continue;
      const base = (v.base ?? 0) + (v.followTerrain === false ? 0 : ground);
      const top = v.top ?? 600;
      if (h < base || h > top) continue;
      const z = (h - base) / (top - base);
      const shape = Math.sin(Math.PI * Math.min(1, z * 1.15)) ** 0.7; // am Boden 0, in der Mitte stark, oben ausklingend
      const core = Math.exp(-dx * dx);
      w += vw * core * shape;
      if (v.inflow) u += -Math.sign(dx) * Math.abs(vw) * v.inflow * core * Math.abs(dx) * (1 - z); // Einströmen unten
    }

    // Am Boden kann die Luft nicht durch das Gelände.
    const agl = h - ground;
    if (agl < 20) { const k = Math.max(0, agl / 20); if (w < 0) w *= k; u *= 0.55 + 0.45 * k; }
    return { u, w };
  }

  /** Schichten zur Zeit t als einfache Liste – passt zu `windLayers: [{from, to, speed}]` im Spiel. */
  function layers(t = (P.t0 ?? 6) * 3600, x = 0) {
    const hr = (((t % DAY) + DAY) % DAY) / 3600;
    return P.layers.map((l) => {
      const m = layerMean(l, hr, x);
      return {
        id: l.id, label: l.label, from: l.from, to: l.to ?? null,
        speed: m.u,                       // m/s entlang +x (Vorzeichen = Richtung im Bild)
        dir: m.dir ?? null,               // Grad, „weht aus“ – null, wenn das Profil nur u kennt
        gust: gustOf(l, hr), followTerrain: !!l.followTerrain, slopeFlow: !!l.slopeFlow,
      };
    });
  }

  return { wind, layers, profile: P, terrainAt: (x) => terrainAt(terrain, x) };
}
