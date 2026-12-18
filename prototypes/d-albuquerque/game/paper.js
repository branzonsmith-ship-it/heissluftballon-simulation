// Reproduzierbare Texturen und Farbmischung für die Landschaft.
(function (HB) {
  'use strict';
  const P = {};
  P.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  };

  P.mix = function (a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
    return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
  };

  HB.abq = HB.abq || {};
  HB.abq.paper = P;
})(globalThis.HB = globalThis.HB || {});
