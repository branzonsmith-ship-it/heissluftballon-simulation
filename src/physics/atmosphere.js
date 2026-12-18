// Atmosphäre: Temperatur, Druck, Dichte, Wind in Abhängigkeit von der Höhe. Reine Funktionen.
(function (HB) {
  'use strict';
  const C = HB.physics.constants;

  function outsideTemp(groundTemp, h) {
    return groundTemp - C.LAPSE * clampH(h);
  }

  // Barometrische Höhenformel (Troposphäre)
  function pressure(groundTemp, h) {
    return C.P0 * Math.pow(1 - (C.LAPSE * clampH(h)) / groundTemp, C.G / (C.R_AIR * C.LAPSE));
  }

  // Ideales Gas: rho = p / (R T)
  function density(p, T) {
    return p / (C.R_AIR * T);
  }

  // Windgeschwindigkeit auf Höhe h in m/s (+ = nach rechts).
  // Mit layers [{from, to, speed}] (Parcours): Windschichten, an den Grenzen über 20 m weich überblendet.
  // Sonst Potenzgesetz, windSpeed gilt in 10 m Höhe.
  function windAt(windSpeed, h, layers) {
    if (layers && layers.length) return layered(layers, h);
    if (!windSpeed) return 0;
    const z = Math.max(h, 1);
    return windSpeed * Math.pow(z / C.WIND_REF_HEIGHT, C.WIND_EXPONENT);
  }

  function layered(layers, h) {
    const BLEND = 20;
    let sum = 0, wsum = 0;
    for (const L of layers) {
      const top = L.to == null ? Infinity : L.to;
      // Gewicht 1 innerhalb der Schicht, fällt an den Rändern linear ab
      const inside = Math.min(h - L.from, top - h);
      const w = Math.max(0, Math.min(1, 0.5 + inside / BLEND));
      sum += w * L.speed; wsum += w;
    }
    return wsum ? sum / wsum : 0;
  }

  function clampH(h) { return Math.min(Math.max(h, 0), 11000); }

  HB.physics.atmosphere = { outsideTemp, pressure, density, windAt };
})(globalThis.HB = globalThis.HB || {});
