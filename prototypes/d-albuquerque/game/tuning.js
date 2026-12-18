// Stellschrauben für das Spielgefühl. Zeiten in Bildschirmsekunden, außer bei *Sim (s).
// Physik, Masse und Windprofil bleiben Sache der Simulation bzw. der Strecke.
(function (HB) {
  'use strict';
  HB.abq = HB.abq || {};
  HB.abq.tuning = {
    timeScale: 8, maxFrame: 0.05, maxDpr: 2,
    launch: { pilotDelay: 0.55, pulseSim: 8.6, scoutSpeed: 1.65, pilotLimit: 3 },
    camera: {
      startX: 0.69, targetX: 0.19, floor: 0.74, phoneFloor: 0.71, phoneWidth: 620,
      flightWidth: 405, portraitWidth: 236, follow: 6, zoomTime: 1.35,
      lead: 9, leadMax: 60, lift: 12, endWait: 1.8, endEase: 1.6,
      playerScale: 1.55, heroHeight: 0.235, heroMin: 84, heroMax: 208, flightMin: 75,
    },
    print: { grain: 0.18, vignette: 0.14, foil: 0.075, traffic: 7, trafficFade: 0.42 },
  };
})(globalThis.HB = globalThis.HB || {});
