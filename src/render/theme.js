// Liest Farben aus CSS-Variablen (styles/theme.css), damit Design-Änderungen nur CSS brauchen.
(function (HB) {
  'use strict';
  HB.render = HB.render || {};
  const cache = {};
  let stamp = 0;

  function color(name, fallback) {
    // Cache pro Sekunde auffrischen, damit Live-Änderungen im Devtools-Inspector sichtbar werden
    const now = Math.floor(performance.now() / 1000);
    if (now !== stamp) { stamp = now; for (const k in cache) delete cache[k]; }
    if (!(name in cache)) {
      const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      cache[name] = v || fallback;
    }
    return cache[name];
  }

  // Interpoliert zwischen zwei Hex-Farben (#rrggbb), t in [0,1]
  function mix(hexA, hexB, t) {
    const a = parse(hexA), b = parse(hexB);
    const c = a.map((v, i) => Math.round(v + (b[i] - v) * Math.min(1, Math.max(0, t))));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }
  function parse(hex) {
    const h = hex.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }

  // Wärmebild-Farbskala: kalt (blau) → heiß (gelb/weiß)
  function thermal(t) {
    const stops = ['#2c3e91', '#7b2ff7', '#e83f6f', '#ff9f1c', '#fff3b0'];
    const x = Math.min(0.999, Math.max(0, t)) * (stops.length - 1);
    const i = Math.floor(x);
    return mix(stops[i], stops[i + 1], x - i);
  }

  HB.render.theme = { color, mix, thermal };
})(globalThis.HB = globalThis.HB || {});
