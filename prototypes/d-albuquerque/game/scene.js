// Platzhalter für das Parallaxe-Modul aus docs/handoffs/d-wind-parallax.md.
// Gleiche Schnittstelle: createScene(canvas, sceneJSON) → { setCamera(x, h, zoom), update(dt), draw() }.
// sceneJSON.layers: [{ shape, depth, color, seed, … }]. depth = Parallaxe-Faktor (0 = Himmel, 1 = Spielebene,
// > 1 = Vordergrund, wird mit drawFront() nach dem Spiel gezeichnet). Weiß nichts von Ballons oder Physik.
(function (HB) {
  'use strict';
  const P = HB.abq.paper;

  function createScene(canvas, sceneJSON) {
    const ctx = canvas.getContext('2d');
    const cam = { x: 0, h: 0, zoom: 1 };
    let t = 0;
    const W = () => canvas.clientWidth, H = () => canvas.clientHeight;
    const sx = (x, p) => W() / 2 + (x - cam.x) * cam.zoom * p;
    // Ferne Ebenen hängen am Horizont statt am Boden, ihre Höhen schrumpfen mit der Tiefe (Luftperspektive).
    const sy = (h, p) => {
      if (p >= 0.8) return H() / 2 + (cam.h - h) * cam.zoom * p;
      const ground = H() / 2 + cam.h * cam.zoom, horizon = Math.min(ground, H() * 0.62 + (ground - H() * 0.62) * 0.2);
      const base = ground * p + horizon * (1 - p);
      return base - h * Math.sqrt(cam.zoom) * Math.pow(p, 0.6) * 0.7;
    };

    // Formen einmal aus Startwert erzeugen
    const layers = sceneJSON.layers.map((L) => {
      const r = P.rng(L.seed || 1), o = Object.assign({}, L);
      if (L.shape === 'ridge') o.pts = P.tornRidge(r, -3000 / L.depth, 3000 / L.depth, 35 / L.depth, 0, L.rough || 100, 9)
        .map(([x, y]) => [x, L.base + y + L.peak * Math.exp(-Math.pow((x - L.peakX) / L.peakW, 2))]);
      if (L.shape === 'mesas') { o.items = []; for (let x = -2000; x < 2000; x += 260 + r() * 300) o.items.push({ x, w: 120 + r() * 240, h: 30 + r() * 45 }); }
      if (L.shape === 'town') { o.items = []; for (let x = -1800; x < 1800; x += 18 + r() * 30) o.items.push({ x, w: 14 + r() * 22, h: 8 + r() * 22 }); }
      if (L.shape === 'clouds') { o.items = []; for (let i = 0; i < 9; i++) o.items.push({ x: -2400 + r() * 4800, alt: 600 + r() * 900, w: 120 + r() * 220, seed: r() * 1e6 }); }
      if (L.shape === 'trees') {
        o.items = [];
        for (let x = L.x0; x < L.x1; x += 22 + r() * 50) {
          const dense = L.denseBelow != null && x < L.denseBelow;
          if (dense || r() < 0.35) o.items.push({ x, h: (dense ? 16 : 9) + r() * 10, w: 10 + r() * 10, c: r() });
        }
      }
      if (L.shape === 'scrub') { o.items = []; for (let x = -1600; x < 1600; x += 60 + r() * 120) o.items.push({ x, kind: r() < 0.5 ? 'cactus' : 'bush', h: 4 + r() * 5, s: r() }); }
      return o;
    });

    function drawLayer(L) {
      const p = L.depth, w = W(), h = H(), z = cam.zoom;
      if (L.shape === 'sky') {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        L.colors.forEach((c, i) => g.addColorStop(i / (L.colors.length - 1), c));
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = P.tone(); ctx.globalAlpha = 0.5; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
      } else if (L.shape === 'sun') {
        P.cut(ctx, (c) => c.arc(sx(L.x, p), sy(L.h, p), L.r, 0, Math.PI * 2), L.color, { border: 3 });
      } else if (L.shape === 'clouds') {
        for (const cl of L.items) {
          const x = sx(cl.x + t * (L.drift || 0), p), y = sy(cl.alt, p), cw = cl.w * z * p * 2.2;
          if (x < -cw || x > w + cw) continue;
          const r = P.rng(cl.seed | 0), blobs = [];
          for (let i = 0; i < 5; i++) blobs.push([x + (i - 2) * cw * 0.18, y - r() * cw * 0.12, cw * (0.14 + r() * 0.1)]);
          P.cut(ctx, (c) => { for (const [bx, by, br] of blobs) { c.moveTo(bx + br, by); c.arc(bx, by, br, 0, Math.PI * 2); } c.rect(x - cw * 0.45, y - 2, cw * 0.9, cw * 0.1); }, L.color, { border: 0, tone: false });
        }
      } else if (L.shape === 'ridge') {
        const pts = L.pts;
        P.cut(ctx, (c) => { c.moveTo(sx(pts[0][0], p), h + 10); for (const [x, y] of pts) c.lineTo(sx(x, p), sy(y, p)); c.lineTo(sx(pts[pts.length - 1][0], p), h + 10); c.closePath(); }, L.color, { border: 2 });
      } else if (L.shape === 'mesas') {
        const y0 = sy(0, p);
        for (const m of L.items) {
          const x = sx(m.x, p), mw = m.w * z * p, mh = y0 - sy(m.h * 1.4, p);
          if (x + mw < 0 || x - mw > w) continue;
          P.cut(ctx, (c) => { c.moveTo(x - mw * 0.6, y0); c.lineTo(x - mw * 0.4, y0 - mh); c.lineTo(x + mw * 0.4, y0 - mh * 0.97); c.lineTo(x + mw * 0.6, y0); c.closePath(); }, L.color, { border: 1.5 });
        }
      } else if (L.shape === 'town') {
        const y2 = sy(0, p);
        P.cut(ctx, (c) => {
          c.moveTo(0, h + 5); c.lineTo(0, y2);
          for (const b of L.items) {
            const x = sx(b.x, p); if (x < -40 || x > w + 40) continue;
            const bw = b.w * z * p, bh = y2 - sy(b.h, p);
            c.lineTo(x, y2); c.lineTo(x, y2 - bh); c.lineTo(x + bw, y2 - bh); c.lineTo(x + bw, y2);
          }
          c.lineTo(w, y2); c.lineTo(w, h + 5); c.closePath();
        }, L.color, { border: 1.5 });
      } else if (L.shape === 'trees') {
        const yt = sy(0, p), s = z * p;
        for (const tr of L.items) {
          const x = sx(tr.x, p); if (x < -40 || x > w + 40) continue;
          const sway = Math.sin(t * 0.8 + tr.x) * 0.6;
          P.cut(ctx, (c) => { c.rect(x - 0.6 * s, yt - tr.h * 0.45 * s, 1.2 * s, tr.h * 0.45 * s); c.ellipse(x + sway, yt - tr.h * 0.65 * s, tr.w * 0.5 * s, tr.h * 0.38 * s, 0, 0, Math.PI * 2); }, tr.c < 0.5 ? L.color : L.color2, { border: 1.5 });
        }
      } else if (L.shape === 'scrub') {
        const y0 = sy(0, p), s = z * p;
        if (y0 > h + 40) return;
        for (const f of L.items) {
          const x = sx(f.x, p); if (x < -80 || x > w + 80) continue;
          if (f.kind === 'cactus') P.cut(ctx, (c) => { c.rect(x - 0.5 * s, y0 - f.h * s, s, f.h * s); c.rect(x - 1.6 * s, y0 - f.h * 0.7 * s, 1.1 * s, 0.6 * s); c.rect(x - 1.6 * s, y0 - f.h * 0.95 * s, 0.6 * s, f.h * 0.3 * s); }, L.color, { border: 2 });
          else P.cut(ctx, (c) => c.ellipse(x, y0, f.h * 0.9 * s, f.h * 0.5 * s, 0, Math.PI, 0), L.color2, { border: 2 });
        }
        P.cut(ctx, (c) => c.rect(-10, y0, w + 20, h - y0 + 20), L.ground, { border: 2, sx: 0, sy: -3 });
      }
    }

    return {
      setCamera(x, h, zoom) { cam.x = x; cam.h = h; cam.zoom = zoom; },
      update(dt) { t += dt; },
      draw() { for (const L of layers) if (L.depth < 1) drawLayer(L); },
      drawFront() { for (const L of layers) if (L.depth > 1) drawLayer(L); },
    };
  }
  HB.abq = HB.abq || {};
  HB.abq.createScene = createScene;
})(globalThis.HB = globalThis.HB || {});
