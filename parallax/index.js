// parallax/ – Papier-Collage-Kulisse mit Tiefe. Kennt weder Ballon noch Physik.
//
//   createScene(canvas, sceneJSON) → { setCamera(x, h, zoom), update(dt), draw(), … }
//
// Welt in Metern (x nach rechts, h nach oben). depth 0 = Spielebene, 1 = Horizont.
// Jede Ebene wird einmal als ausgeschnittenes Stück Papier vorgerendert (weißer Schnittrand, Schlagschatten,
// Foto oder Farbfläche innen) und danach nur noch verschoben – Tönung nach Tiefe kommt beim Zeichnen dazu.

import {
  rng, strSeed, clamp, lerp, project, unproject, depthScale, parallaxFactor,
  shapePoints, bounds, roughen, pointInPolygon, mix, hazeAmount, fogDensityAt, cloudPoints, parseColor,
} from './geometry.js';

export * as geometry from './geometry.js';

export const DEFAULT_STYLE = {
  edge: 3.5,            // px, Breite des weißen Schnittrands (nah); fern schmaler
  edgeColor: '#fbf7ee',
  rough: 1.6,           // px, wie unruhig die Schnittkante ist
  facet: 15,            // px, Länge eines geraden Scherenschnitts
  shadowBlur: 7, shadowDx: 3, shadowDy: 5, shadowAlpha: 0.32,
  grain: 0.16,          // Papierkorn über allem
  halftone: 0.3,        // Rasterpunkte auf fernen Ebenen
  halftoneSize: 6,
  misregister: 1.6,     // px Passerversatz auf fernen Ebenen
  misregisterColor: '#e8507a',
  swayPx: 1.5,          // Ausschlag des Wackelns
  stepFps: 0,           // > 0: alles ruckt wie Stop-Motion
  photoWash: 0.35,      // wie stark Fotos zur Ebenenfarbe hin eingefärbt werden
  photoSaturate: 0.85,
};

export const DEFAULT_ATMOSPHERE = {
  sky: ['#6fc3d9', '#e9f3ea'],
  haze: '#cfe3ee', hazeStrength: 0.55, hazeCurve: 1.3,
  ambient: '#2b2140', ambientStrength: 0,   // Abend/Nacht: nahe Ebenen dunkeln ab
  farScale: 0.55,
};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);   // fehlendes Foto ist kein Fehler: dann bleibt die Farbfläche
    img.src = url;
  });
}

export function createScene(canvas, sceneJSON = {}, opts = {}) {
  const ctx = canvas.getContext('2d');
  const scene = sceneJSON;
  scene.layers = scene.layers || [];
  scene.style = { ...DEFAULT_STYLE, ...(scene.style || {}) };
  scene.atmosphere = { ...DEFAULT_ATMOSPHERE, ...(scene.atmosphere || {}) };
  scene.view = { anchorY: 0.74, zoom: 1, ...(scene.view || {}) };
  const baseUrl = opts.baseUrl || (typeof document !== 'undefined' ? document.baseURI : '');
  const seed = scene.seed ?? strSeed(scene.id || 'scene');

  const cam = { x: 0, h: 0, zoom: scene.view.zoom };
  let target = null, followRate = 3;
  let time = 0;
  const images = new Map();     // url → Image | null | Promise
  const baked = new Map();      // layer → {canvas, ox, oy, res, key, tinted, tintKey}
  const painters = [];
  let grainPattern = null, grainKey = '';
  let dirtyAll = false;

  let ratio = opts.pixelRatio ?? 1;   // Canvas-Pixel je Szenen-Pixel: < 1 rechnet das Bild kleiner (schneller), die Szene bleibt gleich beschrieben
  const view = () => ({ w: canvas.width / ratio, h: canvas.height / ratio, anchorY: scene.view.anchorY, farScale: scene.atmosphere.farScale });

  // ---------- Bilder ----------
  function image(url) {
    if (!url) return null;
    const abs = new URL(url, baseUrl).href;
    if (!images.has(abs)) {
      images.set(abs, null);
      const p = (opts.loadImage || loadImage)(abs).then((img) => { images.set(abs, img || false); dirtyAll = true; return img; });
      pending.push(p);
    }
    return images.get(abs) || null;
  }
  const pending = [];

  // ---------- Vorrendern einer Ebene ----------
  function partsOf(layer) {
    const list = layer.shapes || (layer.shape ? [layer.shape] : []);
    return list.map((s) => ({ shape: s, pts: shapePoints(s) }));
  }

  function bake(layer) {
    const S = scene.style, d = clamp(layer.depth ?? 0, 0, 1);
    const res = scene.view.zoom * depthScale(layer.depth ?? 0, scene.atmosphere.farScale) * (layer.scale ?? 1); // px je Meter
    const edge = (layer.edge ?? S.edge) * lerp(1, 0.45, d);
    const rough = (layer.rough ?? S.rough) * lerp(1, 0.6, d);
    const lseed = seed ^ strSeed(layer.id || JSON.stringify(layer.shape || layer.image || ''));
    const img = layer.image ? image(layer.image) : null;
    const parts = partsOf(layer);
    const mis = d > 0.35 ? S.misregister * (layer.misregister ?? 1) : 0;
    const pad = Math.ceil(edge + S.shadowBlur * 2 + Math.max(Math.abs(S.shadowDx), Math.abs(S.shadowDy)) + mis + 4);

    let bb, drawBody;
    if (img && layer.image) {
      // Freigestelltes Foto (PNG mit Transparenz): Breite in Metern = layer.w
      const wpx = (layer.w ?? img.width) * res, hpx = wpx * img.height / img.width;
      bb = { x0: -wpx / 2, y0: 0, x1: wpx / 2, y1: hpx, w: wpx, h: hpx, px: true };
      drawBody = (c) => {
        // weißer Rand: Silhouette ringsum versetzt stempeln
        const sil = makeCanvas(wpx, hpx), sx = sil.getContext('2d');
        sx.drawImage(img, 0, 0, wpx, hpx); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = S.edgeColor; sx.fillRect(0, 0, wpx, hpx);
        // gekachelte Platten bekommen den Rand nur nach oben/unten – sonst entsteht an jeder Kachelnaht ein weißer Strich
        const side = layer.repeat ? 0 : 1;
        for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; c.drawImage(sil, pad + Math.cos(a) * edge * side, pad + Math.sin(a) * edge); }
        c.drawImage(img, pad, pad, wpx, hpx);
      };
    } else {
      if (parts.length === 0) return null;
      const all = parts.flatMap((p) => p.pts);
      const m = bounds(all);
      bb = { x0: m.x0 * res, y0: m.y0 * res, x1: m.x1 * res, y1: m.y1 * res, w: m.w * res, h: m.h * res };
      const toPx = (pts) => pts.map(([x, y]) => [pad + (x * res - bb.x0), pad + (bb.y1 - y * res)]);
      const trace = (c, pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
      drawBody = (c) => {
        const cut = parts.map((p, i) => roughen(toPx(p.pts), { facet: layer.facet ?? S.facet, amp: rough, seed: lseed + i }));
        const rim = parts.map((p, i) => roughen(toPx(p.pts), { facet: (layer.facet ?? S.facet) * 1.7, amp: rough * 1.8, seed: lseed + 99 + i }));
        if (mis > 0) { // Passerversatz: eine Druckfarbe sitzt daneben
          c.save(); c.translate(mis, -mis * 0.6); c.globalAlpha = 0.55; c.fillStyle = S.misregisterColor;
          rim.forEach((r) => { trace(c, r); c.fill(); }); c.restore();
        }
        if (edge > 0.2 && layer.edge !== 0) {
          c.fillStyle = c.strokeStyle = S.edgeColor; c.lineJoin = 'bevel'; c.lineWidth = edge * 2;
          rim.forEach((r) => { trace(c, r); c.fill(); c.stroke(); });
        }
        parts.forEach((p, i) => {
          const sh = p.shape;
          c.save(); trace(c, cut[i]); c.clip();
          const b = bounds(cut[i]);
          c.fillStyle = sh.color || layer.color || '#888'; c.fillRect(b.x0, b.y0, b.w, b.h);
          const texUrl = sh.texture || layer.texture, tex = texUrl ? image(texUrl) : null;
          if (tex) {
            const tb = layer.texture && !sh.texture ? { x0: pad, y0: pad, w: bb.w, h: bb.h } : b; // Ebenen-Foto über alle Teile, sonst je Teil
            const [rx, ry, rw, rh] = sh.textureRect || layer.textureRect || [0, 0, 1, 1];
            const sw = tex.width * rw, sh2 = tex.height * rh;
            const k = Math.max(tb.w / sw, tb.h / sh2), dw = sw * k, dh = sh2 * k;
            const align = sh.textureAlign ?? layer.textureAlign ?? 0;  // 0 = oben bündig (Kammlinie), 1 = unten
            c.save();
            if ('filter' in c) c.filter = `saturate(${sh.saturate ?? S.photoSaturate}) contrast(1.08)`;
            c.drawImage(tex, tex.width * rx, tex.height * ry, sw, sh2, tb.x0 + (tb.w - dw) / 2, tb.y0 + (tb.h - dh) * align, dw, dh);
            c.restore();
            const wash = sh.wash ?? layer.wash ?? S.photoWash;
            if (wash > 0) { c.globalCompositeOperation = 'color'; c.globalAlpha = wash; c.fillStyle = sh.color || layer.color || '#888'; c.fillRect(b.x0, b.y0, b.w, b.h); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
          } else if (sh.stripes) {
            const n = sh.stripes.length; // senkrechte Bahnen, z. B. Ballonhülle
            sh.stripes.forEach((col, k) => { c.fillStyle = col; c.fillRect(b.x0 + (b.w * k) / n, b.y0, b.w / n + 1, b.h); });
          }
          // etwas Form: oben heller, unten dunkler – bleibt flach, aber nicht tot
          const g = c.createLinearGradient(0, b.y0, 0, b.y0 + b.h);
          g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.10)');
          c.fillStyle = g; c.fillRect(b.x0, b.y0, b.w, b.h);
          // Rasterpunkte auf fernen Ebenen
          const ht = (sh.halftone ?? layer.halftone ?? S.halftone) * d;
          if (ht > 0.02) { c.globalAlpha = Math.min(0.6, ht); c.fillStyle = halftone(c, S.halftoneSize); c.fillRect(b.x0, b.y0, b.w, b.h); c.globalAlpha = 1; }
          c.restore();
        });
      };
    }
    const w = bb.w + pad * 2, h = bb.h + pad * 2;
    const limit = opts.maxSpritePx || 8192, shrink = Math.min(1, limit / Math.max(w, h));
    const body = makeCanvas(w * shrink, h * shrink), bc = body.getContext('2d');
    bc.scale(shrink, shrink); drawBody(bc);
    const out = makeCanvas(body.width, body.height), oc = out.getContext('2d');
    if (layer.shadow !== false && S.shadowAlpha > 0) {
      const sd = lerp(1, 0.5, d) * shrink;
      oc.shadowColor = `rgba(20,14,30,${S.shadowAlpha})`; oc.shadowBlur = S.shadowBlur * sd; oc.shadowOffsetX = S.shadowDx * sd; oc.shadowOffsetY = S.shadowDy * sd;
    }
    oc.drawImage(body, 0, 0);
    // ox/oy: Ankerpunkt der Ebene (lokal 0,0) im Sprite, in px bei Referenz-Zoom
    return { canvas: out, ox: pad - bb.x0, oy: pad + bb.y1, shrink, res, tinted: null, tintKey: '' };
  }

  const halftones = new Map();
  function halftone(c, size) {
    if (!halftones.has(size)) {
      const t = makeCanvas(size, size), x = t.getContext('2d');
      x.fillStyle = 'rgba(255,255,255,0.9)';
      for (const [px, py] of [[size / 2, size / 2], [0, 0], [size, 0], [0, size], [size, size]]) { x.beginPath(); x.arc(px, py, size * 0.24, 0, Math.PI * 2); x.fill(); }
      halftones.set(size, t);
    }
    return c.createPattern(halftones.get(size), 'repeat');
  }

  function bakeKey(layer) {
    const { x, y, sway, visible, ...rest } = layer; // Lage ändert das Sprite nicht
    return JSON.stringify(rest) + '|' + scene.view.zoom + '|' + scene.atmosphere.farScale;
  }

  function sprite(layer) {
    let b = baked.get(layer);
    const key = layer.dynamicKey ?? bakeKey(layer);
    if (!b || b.key !== key || dirtyAll) {
      b = bake(layer);
      if (b) b.key = key;
      baked.set(layer, b);
    }
    return b;
  }

  // Tönung nach Tiefe: Dunst (fern → heller, blauer, flauer) und Umgebungslicht (nah → dunkler am Abend)
  function tinted(layer, b) {
    const A = scene.atmosphere, d = clamp(layer.depth ?? 0, 0, 1);
    const haze = layer.haze === false ? 0 : hazeAmount(d, A.hazeStrength, A.hazeCurve);
    const amb = layer.ambient === false ? 0 : clamp(A.ambientStrength * (1 - d * 0.75), 0, 0.9);
    if (haze < 0.01 && amb < 0.01) return b.canvas;
    const key = `${A.haze}|${haze.toFixed(3)}|${A.ambient}|${amb.toFixed(3)}`;
    if (b.tintKey !== key) {
      const t = b.tinted || makeCanvas(b.canvas.width, b.canvas.height), c = t.getContext('2d');
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, t.width, t.height); c.drawImage(b.canvas, 0, 0);
      c.globalCompositeOperation = 'source-atop';
      if (amb >= 0.01) { c.globalAlpha = amb; c.fillStyle = A.ambient; c.fillRect(0, 0, t.width, t.height); }
      if (haze >= 0.01) { c.globalAlpha = haze; c.fillStyle = A.haze; c.fillRect(0, 0, t.width, t.height); }
      b.tinted = t; b.tintKey = key;
    }
    return b.tinted;
  }

  // ---------- Nebel und Wolken ----------
  // scene.fogs = [{ base, top, depth, density, color, soft, lump, blur, period, drift, offset, veil }]
  // Jedes Band ist eine weiche, kachelbare Schicht in einer Tiefe: es verdeckt, was dahinter liegt.
  // `offset` (m) darf der Aufrufer jederzeit ändern – so kann Nebel mit dem Wind ziehen, ohne dass parallax Wind kennt.
  const fogSprites = new Map();
  function fogList() { return scene.fogs || (scene.fog ? [scene.fog] : []); }

  function bakeFog(f) {
    const key = [f.base, f.top, f.depth, f.color, f.soft, f.lump, f.blur, f.period, f.seed, f.gaps, scene.view.zoom, scene.atmosphere.farScale].join('|');
    const hit = fogSprites.get(f);
    if (hit && hit.key === key) return hit;
    const res = scene.view.zoom * depthScale(f.depth ?? 0.3, scene.atmosphere.farScale);
    const period = f.period ?? 1800, thick = Math.max(6, f.top - f.base);
    const w = Math.min(1536, Math.max(256, Math.round(period * res))), k = w / (period * res);   // k: Sprite-px je Bildschirm-px
    const lump = Math.max(4, (f.lump ?? 0.5) * thick * res * k), blur = Math.max(0, (f.blur ?? 0.35) * thick * res * k);
    const m = Math.ceil(blur * 3) + 2;                         // Rand, damit der Weichzeichner die Kachelnaht nicht aufreißt
    const body = thick * res * k, h = Math.ceil(lump + body + m * 2);
    const raw = makeCanvas(w + m * 2, h), x = raw.getContext('2d');
    const col = f.color || '#e9eef0';
    x.fillStyle = col; x.fillRect(0, m + lump * 0.7, raw.width, body + lump);
    const r = rng(seed + 4242 + (f.seed | 0));
    for (let i = 0; i < 12; i++) {                              // Schwaden an der Oberkante
      const cx = r() * w, cw = (0.1 + r() * 0.22) * w, ch = lump * (0.8 + r() * 1.4);
      const pts = cloudPoints({ w: cw, h: ch, lumps: 4 + Math.floor(r() * 4), seed: seed + i + (f.seed | 0) * 13 });
      for (const off of [-w, 0, w]) { x.beginPath(); pts.forEach(([px, py], j) => { const X = m + cx + off + px, Y = m + lump * 0.8 - py; j ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.closePath(); x.fill(); }
    }
    const soft = makeCanvas(raw.width, h), sx = soft.getContext('2d');
    if (blur > 0.5 && 'filter' in sx) sx.filter = `blur(${blur.toFixed(1)}px)`;
    sx.drawImage(raw, 0, 0); sx.filter = 'none';
    const c = makeCanvas(w, h - m), cx2 = c.getContext('2d');
    cx2.drawImage(soft, -m, 0);
    if ((f.gaps ?? 0) > 0) {                                     // Lücken: Dichte schwankt entlang der Kachel, an den Rändern gleich
      const gr = rng(seed + 808 + (f.seed | 0)), n = 9, vals = Array.from({ length: n }, () => gr());
      const g = cx2.createLinearGradient(0, 0, w, 0);
      for (let i = 0; i <= n; i++) g.addColorStop(i / n, `rgba(0,0,0,${(clamp((vals[i % n] - 0.35) * 1.8, 0, 1) * f.gaps).toFixed(3)})`);
      cx2.globalCompositeOperation = 'destination-out'; cx2.fillStyle = g; cx2.fillRect(0, 0, w, c.height); cx2.globalCompositeOperation = 'source-over';
    }
    if (f.base > 0) {                                           // schwebendes Band (Wolke): unten weich auslaufen
      const fade = Math.max(4, (f.soft ?? thick * 0.5) * res * k);
      cx2.globalCompositeOperation = 'destination-out';
      const g = cx2.createLinearGradient(0, c.height - fade, 0, c.height);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
      cx2.fillStyle = g; cx2.fillRect(0, c.height - fade, w, fade + 2);
    }
    const out = { canvas: c, key, period, k, topPad: (m + lump * 0.8) / (res * k) };   // topPad: Meter über f.top
    fogSprites.set(f, out);
    return out;
  }

  function drawFog(f, alphaMul = 1, depth) {
    if (!f || !(f.density > 0) || !(f.top > f.base)) return;
    const s = bakeFog(f), v = view();
    const d = depth ?? f.depth ?? 0.3;
    const shift = (f.offset ?? 0) + (f.drift ?? 0) * time;
    const p0 = project(0, f.top, d, cam, v);
    const tileW = s.period * p0.k, scale = tileW / s.canvas.width;
    const topY = p0.y - s.topPad * p0.k;
    let x0 = project(shift, 0, d, cam, v).x % tileW; if (x0 > 0) x0 -= tileW;
    ctx.save(); ctx.globalAlpha = clamp(f.density * alphaMul, 0, 1);
    for (let x = x0; x < v.w; x += tileW) ctx.drawImage(s.canvas, x, topY, tileW + 1, s.canvas.height * scale);
    if (!(f.base > 0)) { ctx.fillStyle = f.color || '#e9eef0'; const y = topY + s.canvas.height * scale - 1; if (y < v.h) ctx.fillRect(0, y, v.w, v.h - y); }
    ctx.restore();
  }

  // ---------- Himmelskörper und Licht ----------
  // scene.bodies = [{ kind: 'sun' | 'moon' | 'stars', x, y (0..1 vom Bild), r (px bei 720 Zeilen), color, glow, phase, alpha }]
  function drawBodies() {
    const v = view(), u = v.h / 720;
    for (const b of scene.bodies || []) {
      if (b.visible === false || (b.alpha ?? 1) <= 0) continue;
      ctx.save(); ctx.globalAlpha = b.alpha ?? 1;
      if (b.kind === 'stars') {
        const r = rng(seed + 99);
        for (let i = 0; i < (b.count ?? 140); i++) {
          const sx = r() * v.w, sy = r() ** 1.6 * v.h * 0.7, sz = (0.5 + r() * 1.2) * u, tw = 0.6 + 0.4 * Math.sin(time * (0.6 + r() * 2) + r() * 9);
          ctx.globalAlpha = (b.alpha ?? 1) * tw * (0.4 + r() * 0.6); ctx.fillStyle = r() > 0.8 ? '#ffe9c4' : '#ffffff';
          ctx.beginPath(); ctx.arc(sx, sy, sz, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore(); continue;
      }
      const cx = b.x * v.w, cy = b.y * v.h, R = (b.r ?? 30) * u, col = b.color || '#fff2c0';
      ctx.globalCompositeOperation = 'lighter';                 // Lichthof: weit und schwach, dann eng und hell
      const shrink = Math.min(1, 40 / R) ** 0.6;                 // große Scheiben: Lichthof wächst nicht im selben Maß mit
      for (const [m0, a] of [[14, 0.16], [6, 0.3], [2.6, 0.55]]) {
        const mult = Math.max(1.25, m0 * shrink);
        const g = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * mult);
        g.addColorStop(0, withAlpha(b.glowColor || col, a * (b.glow ?? 1))); g.addColorStop(1, withAlpha(b.glowColor || col, 0));
        ctx.fillStyle = g; ctx.fillRect(cx - R * mult, cy - R * mult, R * mult * 2, R * mult * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.save(); ctx.clip();
      const g = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R);
      if (b.kind === 'moon') {
        g.addColorStop(0, '#fffdf2'); g.addColorStop(0.7, col); g.addColorStop(1, mix(col, '#8a8fa8', 0.45));
        ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        const r = rng(seed + 7);                                // Mare: ein paar weiche, dunklere Flecken
        for (let i = 0, n = 7 + Math.floor(R / 12); i < n; i++) {
          const a = r() * Math.PI * 2, dd = r() ** 0.7 * R * 0.7, rr = R * (0.1 + r() * 0.24);
          const mg = ctx.createRadialGradient(cx + Math.cos(a) * dd, cy + Math.sin(a) * dd, 0, cx + Math.cos(a) * dd, cy + Math.sin(a) * dd, rr);
          mg.addColorStop(0, 'rgba(95,100,125,0.34)'); mg.addColorStop(1, 'rgba(95,100,125,0)');
          ctx.fillStyle = mg; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        }
        if (R > 50) {                                            // große Scheibe: helle Strahlenkrater und feine Sprenkel
          for (let i = 0; i < 4; i++) {
            const a = r() * Math.PI * 2, dd = (0.25 + r() * 0.55) * R, px = cx + Math.cos(a) * dd, py = cy + Math.sin(a) * dd, rr = R * (0.025 + r() * 0.03);
            const cg = ctx.createRadialGradient(px, py, 0, px, py, rr * 5);
            cg.addColorStop(0, 'rgba(255,255,248,0.75)'); cg.addColorStop(0.2, 'rgba(255,255,248,0.22)'); cg.addColorStop(1, 'rgba(255,255,248,0)');
            ctx.fillStyle = cg; ctx.fillRect(px - rr * 5, py - rr * 5, rr * 10, rr * 10);
          }
          for (let i = 0; i < 90; i++) {
            const a = r() * Math.PI * 2, dd = Math.sqrt(r()) * R * 0.95, rr = R * (0.008 + r() * 0.02);
            ctx.fillStyle = r() > 0.5 ? 'rgba(80,86,110,0.16)' : 'rgba(255,255,250,0.14)';
            ctx.beginPath(); ctx.arc(cx + Math.cos(a) * dd, cy + Math.sin(a) * dd, rr, 0, Math.PI * 2); ctx.fill();
          }
        }
        const ph = b.phase ?? 0.78;                             // 1 = voll, 0.5 = halb: Erdschatten als versetzte Scheibe
        if (ph < 0.99) { ctx.fillStyle = withAlpha(b.shadowColor || '#0c1030', 0.6); ctx.beginPath(); ctx.arc(cx - R * 2.05 * ph, cy - R * 0.08, R * 1.04, 0, Math.PI * 2); ctx.fill(); }
      } else {
        g.addColorStop(0, mix(col, '#ffffff', 0.8)); g.addColorStop(0.6, mix(col, '#ffffff', 0.3)); g.addColorStop(1, col);
        ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      }
      ctx.restore(); ctx.restore();
    }
  }

  // Streulicht: nach jeder fernen Ebene legt sich ein Schein um die Lichtquelle über das Bild –
  // Dunst und Nebel zwischen Betrachter und Sonne leuchten, ferne Kämme saufen im Gegenlicht ab.
  function lightPass(depth, weightSum) {
    const L = scene.light;
    if (!L || !(L.strength > 0) || depth < 0.12) return;
    const v = view(), cx = L.x * v.w, cy = L.y * v.h, R = (L.radius ?? 0.6) * v.w;
    const a = clamp(L.strength * (clamp(depth, 0, 1) ** 1.3) / Math.max(1, weightSum), 0, 1);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, withAlpha(L.color || '#ffb070', a)); g.addColorStop(0.35, withAlpha(L.color || '#ffb070', a * 0.45)); g.addColorStop(1, withAlpha(L.color || '#ffb070', 0));
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, 0, v.w, v.h); ctx.restore();
  }

  function withAlpha(c, a) { const [r, g, b] = parseColor(c); return `rgba(${r | 0},${g | 0},${b | 0},${clamp(a, 0, 1).toFixed(3)})`; }

  // ---------- Zeichnen ----------
  function layerTime(layer) {
    const fps = layer.step ?? scene.style.stepFps;
    return fps > 0 ? Math.floor(time * fps) / fps : time;
  }

  function drawLayer(layer) {
    if (layer.visible === false) return;
    const b = sprite(layer);
    if (!b) return;
    const v = view(), d = layer.depth ?? 0;
    const pr = project(layer.x ?? 0, layer.y ?? 0, d, cam, v);
    const k = cam.zoom / scene.view.zoom / b.shrink;   // Sprite-px → Bildschirm-px
    const src = tinted(layer, b);
    const t = layerTime(layer), sw = layer.sway ?? 0;
    const ph = (strSeed(layer.id || '') % 628) / 100;
    const dx = sw ? Math.sin(t * 1.3 + ph) * scene.style.swayPx * sw : 0;
    const dy = sw ? Math.sin(t * 0.9 + ph * 2) * scene.style.swayPx * sw * 0.5 : 0;
    const rot = (layer.rotation ?? 0) + (sw ? Math.sin(t * 1.1 + ph) * 0.006 * sw : 0);
    const w = src.width * k, h = src.height * k;
    const put = (sx) => {
      if (sx - b.ox * b.shrink * k > v.w || sx + w < 0) return;
      if (rot) { ctx.save(); ctx.translate(sx + dx, pr.y + dy); ctx.rotate(rot); ctx.drawImage(src, -b.ox * b.shrink * k, -b.oy * b.shrink * k, w, h); ctx.restore(); }
      else ctx.drawImage(src, Math.round(sx + dx - b.ox * b.shrink * k), Math.round(pr.y + dy - b.oy * b.shrink * k), w, h);
    };
    ctx.globalAlpha = layer.alpha ?? 1;
    if (layer.repeat) {
      const period = layer.repeat * pr.k * (layer.scale ?? 1);
      let x = (((pr.x % period) + period) % period) - period * (Math.ceil(w / period) + 1);
      for (; x < v.w + w; x += period) put(x);
    } else put(pr.x);
    ctx.globalAlpha = 1;
  }

  function drawSky() {
    const A = scene.atmosphere, v = view();
    const g = ctx.createLinearGradient(0, 0, 0, v.h * (A.skyEnd ?? 1));   // skyEnd: wo der unterste Farbton sitzt (Horizonthöhe)
    const stops = A.sky.length > 1 ? A.sky : [A.sky[0], A.sky[0]];
    stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
    ctx.fillStyle = g; ctx.fillRect(0, 0, v.w, v.h);
    drawBodies();
  }

  function drawGrain() {
    const a = scene.style.grain;
    if (!(a > 0)) return;
    if (!grainPattern || grainKey !== String(seed)) {
      const c = makeCanvas(256, 256), x = c.getContext('2d'), img = x.createImageData(256, 256), r = rng(seed + 5);
      for (let i = 0; i < img.data.length; i += 4) { const g = 150 + r() * 105; img.data[i] = g; img.data[i + 1] = g - 4; img.data[i + 2] = g - 12; img.data[i + 3] = 255; }
      x.putImageData(img, 0, 0);
      x.strokeStyle = 'rgba(90,70,50,0.25)'; x.lineWidth = 0.6; // ein paar Papierfasern
      for (let i = 0; i < 26; i++) { const fx = r() * 256, fy = r() * 256, fa = r() * Math.PI; x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + Math.cos(fa) * 9, fy + Math.sin(fa) * 9); x.stroke(); }
      grainPattern = ctx.createPattern(c, 'repeat'); grainKey = String(seed);
    }
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = a; ctx.fillStyle = grainPattern; ctx.fillRect(0, 0, canvas.width / ratio, canvas.height / ratio); ctx.restore();
  }

  function draw() {
    const v = view();
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    drawSky();
    // Alles nach Tiefe sortiert: fern zuerst. Bei gleicher Tiefe gilt die Reihenfolge in der Liste.
    const items = [];
    scene.layers.forEach((l, i) => items.push({ d: l.depth ?? 0, o: i, l }));
    painters.forEach((p, i) => items.push({ d: p.depth, o: 1000 + i, p }));
    fogList().forEach((f, i) => { if (f.density > 0) items.push({ d: f.depth ?? 0.3, o: -1 - i, fog: f }); });
    items.sort((a, b) => b.d - a.d || a.o - b.o);
    const api = { ctx, cam, view: v, time, toScreen: (x, h, depth = 0) => project(x, h, depth, cam, v) };
    const weightSum = items.reduce((sum, it) => sum + (it.d >= 0.12 ? clamp(it.d, 0, 1) ** 1.3 : 0), 0);
    for (const it of items) {
      if (it.l) { drawLayer(it.l); if (it.l.visible !== false && it.l.light !== false) lightPass(it.d, weightSum); }
      else if (it.fog) { drawFog(it.fog, 1); lightPass(it.d, weightSum); }
      else { ctx.save(); it.p.fn(api); ctx.restore(); }
    }
    // dünner Schleier ganz vorn: was in der Spielebene im Nebel steckt, verblasst ebenfalls
    for (const f of fogList()) if ((f.veil ?? 0) > 0) drawFog(f, f.veil, 0);
    drawGrain();
    dirtyAll = false;
  }

  function update(dt) {
    time += dt;
    if (target) {
      const t = typeof target === 'function' ? target() : target;
      const f = 1 - Math.exp(-followRate * dt);
      cam.x += (t.x - cam.x) * f; cam.h += ((t.h ?? cam.h) - cam.h) * f;
      if (t.zoom) cam.zoom += (t.zoom - cam.zoom) * f;
    }
  }

  return {
    scene, camera: cam,
    setCamera(x, h, zoom) { cam.x = x; if (h != null) cam.h = h; if (zoom) cam.zoom = zoom; },
    /** Kamera folgt weich einem Ziel: Objekt {x, h, zoom?} oder Funktion, die eines liefert. null = aus. */
    follow(t, rate = 3) { target = t; followRate = rate; },
    update, draw,
    /** Eigene Zeichnung zwischen den Ebenen (Windstreifen, Figuren …). fn({ctx, toScreen, cam, view, time}) */
    addPainter(depth, fn) { const p = { depth, fn }; painters.push(p); return () => painters.splice(painters.indexOf(p), 1); },
    addLayer(layer) { scene.layers.push(layer); return layer; },
    removeLayer(layer) { const i = scene.layers.indexOf(layer); if (i >= 0) scene.layers.splice(i, 1); baked.delete(layer); },
    layer(id) { return scene.layers.find((l) => l.id === id) || null; },
    /** Nach Änderungen an Stil/Ebenen aufrufen, die das Aussehen der Papierstücke betreffen. */
    setPixelRatio(r) { ratio = r; },
    invalidate() { dirtyAll = true; fogSprites.clear(); grainPattern = null; },
    setAtmosphere(a) { Object.assign(scene.atmosphere, a); },
    setFog(f) { scene.fog = f ? { ...(scene.fog || {}), ...f } : null; },
    fogDensityAt(h) { return fogList().reduce((m, f) => Math.max(m, fogDensityAt(f, h)), 0); },
    toScreen(x, h, depth = 0) { return project(x, h, depth, cam, view()); },
    toWorld(sx, sy, depth = 0) { return unproject(sx, sy, depth, cam, view()); },
    /** Trefferform einer Ebene in Weltmetern – die glatte Vorlage, ohne Schnittkante und ohne Wackeln. */
    hitShape(id) {
      const l = typeof id === 'string' ? scene.layers.find((q) => q.id === id) : id;
      if (!l) return [];
      const src = l.hit ? [{ pts: l.hit }] : partsOf(l);
      return src.map((p) => p.pts.map(([x, y]) => [x * (l.scale ?? 1) + (l.x ?? 0), y * (l.scale ?? 1) + (l.y ?? 0)]));
    },
    hitTest(x, h, id) { return this.hitShape(id).some((pts) => pointInPolygon(x, h, pts)); },
    /** Erfüllt, sobald alle Fotos geladen (oder als fehlend erkannt) sind. */
    ready() { scene.layers.forEach((l) => { image(l.image); image(l.texture); (l.shapes || []).forEach((s) => image(s.texture)); if (l.shape) image(l.shape.texture); }); return Promise.all(pending).then(() => true); },
    get time() { return time; },
  };
}
