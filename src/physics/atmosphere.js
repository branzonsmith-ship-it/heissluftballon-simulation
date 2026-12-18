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

  // Windgeschwindigkeit auf Höhe h (Potenzgesetz), windSpeed gilt in 10 m
  function windAt(windSpeed, h) {
    if (!windSpeed) return 0;
    const z = Math.max(h, 1);
    return windSpeed * Math.pow(z / C.WIND_REF_HEIGHT, C.WIND_EXPONENT);
  }

  function clampH(h) { return Math.min(Math.max(h, 0), 11000); }

  HB.physics.atmosphere = { outsideTemp, pressure, density, windAt };
})(globalThis.HB = globalThis.HB || {});
