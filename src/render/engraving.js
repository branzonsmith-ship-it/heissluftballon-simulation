// Werkzeuge für den Kupferstich-Look: Papier, Schraffur, Punktierung, gezeichnete Linien.
(function (HB) {
  'use strict';
  HB.render = HB.render || {};
  const T = () => HB.render.theme;

  // Deterministischer Zufall, damit Schraffuren nicht flimmern
  function rng(seed) {
    let s = (seed * 9301 + 49297) % 233280;
    return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }

  /** Papiergrund mit Fasern, Stockflecken und Randabdunklung – einmal pro Größe vorberechnet. */
  function paper(w, h, dpr) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = T().color('--paper', '#efe5cf');
    g.fillRect(0, 0, w, h);
    const r = rng(7);
    // Fasern
    g.strokeStyle = 'rgba(120,95,60,0.06)';
    g.lineWidth = 0.6;
    for (let i = 0; i < (w * h) / 900; i++) {
      const x = r() * w, y = r() * h, a = r() * Math.PI, l = 3 + r() * 8;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    // Stockflecken
    for (let i = 0; i < 14; i++) {
      const x = r() * w, y = r() * h, rad = 4 + r() * 22;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, 'rgba(150,105,50,0.10)'); grd.addColorStop(1, 'rgba(150,105,50,0)');
      g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // Randabdunklung
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(110,80,40,0)'); v.addColorStop(1, 'rgba(110,80,40,0.22)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    return c;
  }

  /**
   * Parallele Schraffur innerhalb des aktuellen Clip-Bereichs.
   * angle in rad, spacing in px; spacingFn(x,y) optional für Verläufe.
   */
  function hatch(ctx, box, angle, spacing, width, color, wobble) {
    const { x, y, w, h } = box;
    const diag = Math.hypot(w, h);
    const cx = x + w / 2, cy = y + h / 2;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    ctx.save();
    ctx.strokeStyle = color || T().color('--ink', '#2b2118');
    ctx.lineWidth = width || 0.7;
    ctx.beginPath();
    for (let d = -diag / 2; d <= diag / 2; d += spacing) {
      const px = cx - sin * d, py = cy + cos * d;
      const steps = wobble ? 6 : 1;
      for (let s = 0; s <= steps; s++) {
        const t = -diag / 2 + (diag * s) / steps;
        const wv = wobble ? Math.sin(d * 0.7 + s * 1.9) * wobble : 0;
        const X = px + cos * t - sin * wv, Y = py + sin * t + cos * wv;
        s ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  /** Punktierung (Stipple) in einer Fläche; density = Punkte pro 100 px². */
  function stipple(ctx, box, density, seed, color, size) {
    const r = rng(seed || 3);
    ctx.save();
    ctx.fillStyle = color || T().color('--ink', '#2b2118');
    const n = Math.round((box.w * box.h * density) / 100);
    for (let i = 0; i < n; i++) {
      ctx.fillRect(box.x + r() * box.w, box.y + r() * box.h, size || 0.9, size || 0.9);
    }
    ctx.restore();
  }

  /** Beschriftung im Stil eines Stichs: Serifen, Papier-Hof für Lesbarkeit. */
  function label(ctx, text, x, y, opts) {
    const o = opts || {};
    ctx.save();
    ctx.font = `${o.italic ? 'italic ' : ''}${o.size || 14}px ${o.sc ? '"IM Fell English SC"' : '"IM Fell English"'}, Georgia, serif`;
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = T().color('--paper', '#efe5cf');
    ctx.strokeText(text, x, y);
    ctx.fillStyle = o.color || T().color('--ink', '#2b2118');
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  /** Pfeil wie in einer Lehrtafel: feiner Schaft, gefüllte Spitze, Buchstabe an der Spitze. */
  function arrow(ctx, x, y, dx, dy, letter, color) {
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const ink = color || T().color('--ink', '#2b2118');
    const a = Math.atan2(dy, dx);
    ctx.save();
    ctx.strokeStyle = ink; ctx.fillStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx - Math.cos(a) * 8, y + dy - Math.sin(a) * 8); ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(x + 3 * Math.sin(a), y - 3 * Math.cos(a)); ctx.lineTo(x - 3 * Math.sin(a), y + 3 * Math.cos(a)); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + dx - 13 * Math.cos(a - 0.32), y + dy - 13 * Math.sin(a - 0.32));
    ctx.quadraticCurveTo(x + dx - 9 * Math.cos(a), y + dy - 9 * Math.sin(a), x + dx - 13 * Math.cos(a + 0.32), y + dy - 13 * Math.sin(a + 0.32));
    ctx.closePath(); ctx.fill();
    ctx.restore();
    if (letter) label(ctx, letter, x + dx + Math.cos(a) * 14, y + dy + Math.sin(a) * 14, { size: 22, italic: true, color: ink });
  }

  HB.render.engraving = { paper, hatch, stipple, label, arrow, rng };
})(globalThis.HB = globalThis.HB || {});
