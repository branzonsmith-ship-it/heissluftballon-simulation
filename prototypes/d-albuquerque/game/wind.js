// Platzhalter für das Wind-Modul aus docs/handoffs/d-wind-parallax.md.
// Gleiche Schnittstelle: createWindField(profile) → { wind(x, h, t) → {u, w}, layers() }.
// u = waagrecht in m/s (+ = rechts/Norden), w = senkrecht (hier noch 0). Das echte Modul ersetzt diese Datei.
(function (HB) {
  'use strict';
  function createWindField(profile) {
    const layers = profile.layers;
    const BLEND = profile.blend || HB.abq.tune.world.windBlend; // m, weicher Übergang an Schichtgrenzen
    function u(h) {
      let sum = 0, wsum = 0;
      for (const L of layers) {
        const top = L.to == null ? Infinity : L.to;
        const inside = Math.min(h - L.from, top - h);
        const w = Math.max(0, Math.min(1, 0.5 + inside / BLEND));
        sum += w * L.speed; wsum += w;
      }
      // Gleiche Bodenreibung wie in wind/index.js, auch beim Doppelklick
      // auf die rohe Quellseite ohne geladene ES-Module.
      const surface=.55+.45*Math.max(0,Math.min(1,h/20));
      return wsum ? sum / wsum * surface : 0;
    }
    return {
      wind(x, h, t) { return { u: u(h), w: 0 }; },
      layers() { return layers.slice(); },
    };
  }
  HB.abq = HB.abq || {};
  HB.abq.createWindField = createWindField;
})(globalThis.HB = globalThis.HB || {});
