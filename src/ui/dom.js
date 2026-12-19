// Kleine DOM-Helfer, von allen ui/-Modulen genutzt.
(function (HB) {
  'use strict';
  HB.ui = HB.ui || {};
  HB.ui.dom = {
    // Holt Element per data-ref innerhalb von root
    ref(root, name) { return root.querySelector(`[data-ref="${name}"]`); },
    html(el, markup) { el.innerHTML = markup; return el; },
    toC(k) { return k - 273.15; },
    fmt(v, digits) { return Number.isFinite(v) ? v.toFixed(digits) : '–'; },
  };
})(globalThis.HB = globalThis.HB || {});
