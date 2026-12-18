// Stellschrauben für das Spielgefühl. Zeiten in Bildschirmsekunden, außer bei *Sim (s).
// Physik, Masse und Windprofil bleiben Sache der Simulation bzw. der Strecke.
(function (HB) {
  'use strict';
  HB.abq = HB.abq || {};
  HB.abq.tuning = {
    timeScale: 6, maxFrame: 0.05, maxDpr: 2,
    launch: { pilotDelay: 0.55, pulseSim: 8.6, scoutSpeed: 2.4, pilotLimit: 3 },
    route: {
      field: {x0:-98,x1:101}, target: {x:-320,r:44,center:9},
      pole: {x:127,h:35,rx:23,ry:17}, plane: {alt:425,every:70},
      soft: 2.5, settleSim: 6, poleCenter: 0.45,
    },
    lesson: {
      lead: 0.63, pulseRate: 0.36, climbAt: -300, climbNet: 80, climbLimitSim: 20,
      ventSim: 3, brakeHeight: 125, brakeSim: 15.8, cueHeight: 155,
      previewStep: 0.125, lookSim: 225, refreshSim: 0.62, markerLimitSim: 110,
      demoReaction: 0.54, showAim: 190,
    },
    camera: {
      startX: 0.69, targetX: 0.19, floor: 0.74, phoneFloor: 0.71, phoneWidth: 620,
      flightWidth: 405, portraitWidth: 236, follow: 6, zoomTime: 1.35,
      lead: 9, leadMax: 60, lift: 12, endWait: 1.8, endEase: 1.6,
      playerScale: 1.55, heroHeight: 0.235, heroMin: 84, heroMax: 208, flightMin: 75,
    },
    preview: { seconds: 3.25, samples: 18, width: 3, minLength: 13, arrow: 9, alpha: 0.88 },
    flame: {
      attack: 23, release: 4.8, breathe: 0.038, pulse: 5.2, flicker: 31,
      glow: 0.86, plume: 9.5, ventHeight: 8, recoil: 0.09, settle: 5.6,
    },
    sound: {
      volume: 0.55, roar: 0.7, low: 0.34, hiss: 0.11, air: 0.08, cue: 0.11, shift: 0.095,
      ignition: 0.25, attack: 0.018, release: 0.12, ignitionTime: 0.22,
      burnerHz: 580, ventHz: 2200, lowHz: 120, planeRange: 440,
    },
    cues: {
      base: 0.653, rung: 18, rungRatio: 0.03, calm: 0.7,
      deadzone: 0.09, riseScale: 13, minArrow: 12, maxArrow: 32, windLength: 27,
      bob: 3, bobHz: 4, wisps: 21, wispAlpha: 0.62, wispLength: 4.8,
    },
    print: { grain: 0.18, vignette: 0.14, foil: 0.075, traffic: 7, trafficFade: 0.42 },
  };
})(globalThis.HB = globalThis.HB || {});
