// Papier-Collage-Werkzeuge: ausgeschnittene Formen mit weißem Schnittrand, Schlagschatten und Rasterpunkten
// (Zeitungsdruck). Nur Darstellung – kennt kein Spiel.
(function (HB) {
  'use strict';
  const P = {};
  let tone = null, toneLight = null, grain = null;

  function dotPattern(ctx, size, r, color) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'); x.fillStyle = color;
    x.beginPath(); x.arc(size / 2, size / 2, r, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.arc(size, 0, r, 0, Math.PI * 2); x.arc(0, size, r, 0, Math.PI * 2); x.arc(size, size, r, 0, Math.PI * 2); x.fill();
    return ctx.createPattern(c, 'repeat');
  }

  P.init = function (ctx) {
    tone = dotPattern(ctx, 7, 1.5, 'rgba(30,20,10,0.16)');
    toneLight = dotPattern(ctx, 6, 1.1, 'rgba(255,255,255,0.22)');
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'); const img = x.createImageData(256, 256);
    let s = 12345;
    for (let i = 0; i < img.data.length; i += 4) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const v = 200 + (s % 56);
      img.data[i] = v; img.data[i + 1] = v - 6; img.data[i + 2] = v - 18; img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    grain = ctx.createPattern(c, 'repeat');
  };

  /** Form ausschneiden: build() legt den Pfad an. */
  P.cut = function (ctx, build, color, o) {
    o = o || {};
    const border = o.border == null ? 2.5 : o.border;
    ctx.save();
    ctx.beginPath(); build(ctx);
    if (border > 0) {
      if (o.shadow !== false) {
        ctx.shadowColor = o.shadowColor || 'rgba(50,30,15,' + HB.abq.tune.art.paperShadow + ')';
        ctx.shadowOffsetX = o.sx == null ? 3 : o.sx; ctx.shadowOffsetY = o.sy == null ? 4 : o.sy;
      }
      ctx.lineJoin = 'round'; ctx.lineWidth = border * 2; ctx.strokeStyle = o.edge || '#fbf6ea'; ctx.stroke();
      ctx.shadowColor = 'transparent';
    }
    ctx.fillStyle = color; ctx.fill();
    if (o.tone !== false && tone) { ctx.fillStyle = o.light ? toneLight : tone; ctx.fill(); }
    ctx.restore();
  };

  P.tone = () => tone;
  P.grain = function (ctx, w, h, alpha) {
    if (!grain) return;
    ctx.save(); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = grain; ctx.fillRect(0, 0, w, h); ctx.restore();
  };

  /** Zufallszahlen mit Startwert, damit die Collage bei jedem Laden gleich aussieht. */
  P.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  };

  /** Gerissene Papierkante: Punktliste [x, y] entlang einer Grundlinie. */
  P.tornRidge = function (r, x0, x1, step, base, amp, rough) {
    const pts = []; let y = base;
    for (let x = x0; x <= x1 + step; x += step) {
      y += (r() - 0.5) * amp * 0.6; y += (base - y) * 0.12;
      pts.push([x, y + (r() - 0.5) * rough]);
    }
    return pts;
  };

  P.mix = function (a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
    return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
  };

  HB.abq = HB.abq || {};
  HB.abq.paper = P;
})(globalThis.HB = globalThis.HB || {});
