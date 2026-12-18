// Reine Geometrie- und Farbhelfer für parallax/ – kein DOM, in Node testbar.

export function rng(seed) {
  let s = (seed | 0) || 1;
  return () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function strSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < String(str).length; i++) { h ^= String(str).charCodeAt(i); h = Math.imul(h, 16777619); }
  return h | 0;
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, f) => a + (b - a) * f;

// ---------- Projektion ----------
// depth 0 = Spielebene (bewegt sich 1:1 mit der Kamera), depth 1 = Horizont (steht still).
// Negative Tiefe = Vordergrund, zieht schneller vorbei.

export function parallaxFactor(depth) { return 1 - depth; }

export function depthScale(depth, farScale = 0.55) { return depth <= 0 ? 1 - depth * 0.5 : lerp(1, farScale, clamp(depth, 0, 1)); }

/** Welt (x, h in Metern, in der Ebene `depth`) → Bildschirm (px). view = {w, h, anchorY, farScale}. */
export function project(x, h, depth, cam, view) {
  const p = parallaxFactor(depth), k = cam.zoom * depthScale(depth, view.farScale);
  return { x: view.w / 2 + (x - cam.x * p) * k, y: view.h * view.anchorY - (h - cam.h * p) * k, k };
}

export function unproject(sx, sy, depth, cam, view) {
  const p = parallaxFactor(depth), k = cam.zoom * depthScale(depth, view.farScale);
  return { x: (sx - view.w / 2) / k + cam.x * p, h: (view.h * view.anchorY - sy) / k + cam.h * p };
}

// ---------- Formen (alle in Metern, y nach oben, Ursprung = Ankerpunkt der Ebene) ----------

function valueNoise1(x, seed) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  const h = (n) => { let v = Math.imul(n ^ seed, 374761393); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
  return lerp(h(i), h(i + 1), u);
}

/**
 * Silhouette eines Höhenzugs als geschlossenes Vieleck.
 * style: 'rolling' (weich), 'jagged' (gezackt), 'mesa' (Tafelberge), 'cones' (Feenkamine), 'cliff' (Steilküste nach links).
 * tile: true → linker und rechter Rand gleich hoch, damit sich die Ebene kacheln lässt.
 */
export function ridgePoints({ width = 2000, height = 200, base = 80, style = 'rolling', roughness = 0.5, features = 6, seed = 1, step, tile = true } = {}) {
  const r = rng(seed);
  const n = Math.max(8, Math.round(width / (step || Math.max(12, width / 120))));
  const top = [];
  const phase = r() * 100;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const uu = tile ? Math.cos(u * Math.PI * 2) * features / 6 + phase : u * features + phase; // Kreis im Rauschraum → kachelbar
    const vv = tile ? Math.sin(u * Math.PI * 2) * features / 6 : 0;
    let y = valueNoise1(uu + vv * 1.7, seed) * 0.65 + valueNoise1(uu * 2.3 - vv, seed + 3) * 0.35;
    if (style === 'jagged') y = y * 0.75 + Math.abs(valueNoise1(u * features * 4 + phase, seed + 9) - 0.5) * roughness;
    if (style === 'rolling') y = y * (0.8 + 0.2 * roughness);
    if (style === 'mesa') { const q = Math.round(y * 3) / 3; y = lerp(y, q, 0.85) + (r() - 0.5) * 0.03 * roughness; }
    if (style === 'cliff') {
      // Steilküste: links senkrecht aus dem Meer, mit Absätzen; dahinter ein welliger Rücken, der nach rechts ansteigt
      const face = clamp(u / 0.05, 0, 1) ** 0.45;
      const ledge = Math.round(face * 4) / 4;
      y = lerp(face, ledge, 0.5) * (0.55 + 0.25 * y + 0.2 * u) + (u > 0.03 ? (valueNoise1(u * 40 + phase, seed + 5) - 0.5) * 0.06 * roughness : 0);
    }
    top.push([u * width - width / 2, clamp(y, 0, 1.2) * height]);
  }
  if (style === 'cones') {
    // Feenkamine: schlanke Kegel mit Deckstein auf einem flachen Rücken.
    const out = [];
    const count = Math.max(2, Math.round(features));
    const slots = Array.from({ length: count }, (_, i) => ({ c: (i + 0.5 + (r() - 0.5) * 0.5) / count, w: 0.018 + r() * 0.02, hgt: 0.55 + r() * 0.45 }));
    for (const [x, y] of top) {
      const u = (x + width / 2) / width;
      let yy = y * 0.3;
      for (const s of slots) {
        const d = Math.abs(u - s.c) / s.w;
        if (d < 1) { const cone = (1 - d) ** 0.8; const cap = d < 0.33 ? 0.12 : 0; yy = Math.max(yy, height * s.hgt * (cone * 0.88 + cap)); }
      }
      out.push([x, yy]);
    }
    top.splice(0, top.length, ...out);
  }
  if (tile) top[top.length - 1][1] = top[0][1];
  return [[-width / 2, -base], ...top, [width / 2, -base]];
}

/** Wolke / Nebelfetzen als klumpiges Vieleck. */
export function cloudPoints({ w = 300, h = 90, lumps = 7, seed = 1 } = {}) {
  const r = rng(seed), pts = [], n = lumps * 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const bump = 0.78 + 0.22 * Math.abs(Math.sin(a * lumps / 2 + r() * 0.4));
    const flat = Math.sin(a) < 0 ? 0.45 : 1; // Unterseite flach
    pts.push([Math.cos(a) * w / 2 * bump, Math.sin(a) * h / 2 * bump * flat]);
  }
  return pts;
}

export function ellipsePoints({ rx = 50, ry = 50, n = 28 } = {}) {
  return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * rx, Math.sin(a) * ry]; });
}

export function rectPoints({ w = 100, h = 100, x = 0, y = 0 } = {}) { return [[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]]; }

/** Offene Geländelinie [[x, h], …] → geschlossenes Vieleck bis `base` unter den tiefsten Punkt. */
export function terrainPoints({ points, base = 200 }) {
  const lo = Math.min(...points.map((p) => p[1])) - base;
  return [[points[0][0], lo], ...points, [points[points.length - 1][0], lo]];
}

/** Form-Beschreibung → Punkte in Metern. Das ist zugleich die Trefferform (Hitbox): ungeglättet, ohne Schnittkante. */
export function shapePoints(shape) {
  switch (shape.kind) {
    case 'polygon': return shape.points.map((p) => [p[0], p[1]]);
    case 'ridge': return ridgePoints(shape);
    case 'cloud': return cloudPoints(shape).map(([x, y]) => [x + (shape.x || 0), y + (shape.y || 0)]);
    case 'ellipse': return ellipsePoints(shape).map(([x, y]) => [x + (shape.x || 0), y + (shape.y || 0)]);
    case 'rect': return rectPoints(shape);
    case 'terrain': return terrainPoints(shape);
    default: throw new Error(`Unbekannte Form: ${shape.kind}`);
  }
}

export function bounds(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

/**
 * Scherenschnitt-Kante: Umriss in geraden Schnitten der Länge ~facet (px) neu abtasten und leicht versetzen.
 * amp begrenzt den Versatz (px) – die Trefferform bleibt die unveränderte Vorlage.
 */
export function roughen(pts, { facet = 14, amp = 1.5, seed = 1 } = {}) {
  if (amp <= 0 && facet <= 0) return pts.map((p) => [p[0], p[1]]);
  const r = rng(seed), out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    out.push([a[0] + (r() - 0.5) * amp, a[1] + (r() - 0.5) * amp]); // Ecken bleiben (fast) stehen
    if (facet > 0 && len > facet * 1.6) {
      const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      let d = facet * (0.6 + r() * 0.8);
      while (d < len - facet * 0.5) {
        const o = (r() - 0.5) * 2 * amp;
        out.push([a[0] + (b[0] - a[0]) * d / len + nx * o, a[1] + (b[1] - a[1]) * d / len + ny * o]);
        d += facet * (0.6 + r() * 0.8);
      }
    }
  }
  return out;
}

export function pointInPolygon(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// ---------- Farbe ----------

export function parseColor(c) {
  if (Array.isArray(c)) return c;
  let m = /^#([0-9a-f]{3})$/i.exec(c);
  if (m) return [...m[1]].map((ch) => parseInt(ch + ch, 16));
  m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = /^rgba?\(([^)]+)\)$/i.exec(c);
  if (m) return m[1].split(',').slice(0, 3).map((v) => Number(v));
  throw new Error(`Farbe nicht lesbar: ${c}`);
}

export function toHex(rgb) { return '#' + rgb.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }

export function mix(a, b, f) { const A = parseColor(a), B = parseColor(b); return toHex(A.map((v, i) => lerp(v, B[i], clamp(f, 0, 1)))); }

/** Luftperspektive: wie stark eine Ebene in der Tiefe zum Dunst hin kippt (0..1). */
export function hazeAmount(depth, strength = 0.55, curve = 1.3) { return clamp(strength * clamp(depth, 0, 1) ** curve, 0, 0.95); }

/** Nebeldichte (0..1) in der Höhe h für ein Band {base, top, density, soft}. */
export function fogDensityAt(fog, h) {
  if (!fog || !(fog.density > 0)) return 0;
  const soft = Math.max(1, fog.soft ?? 25);
  const up = clamp((fog.top - h) / soft, 0, 1), down = fog.base <= 0 ? 1 : clamp((h - fog.base) / soft, 0, 1);
  return fog.density * up * down;
}
