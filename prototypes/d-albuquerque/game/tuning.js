// Stellschrauben für Prototyp D. Zeiten in echten Sekunden, Strecken in m, sofern nicht anders angegeben.
// Physikalische Größen des Ballons liegen weiter in src/physics. Keine Korrektur der Geschwindigkeit.
(function (HB) {
  'use strict';
  HB.abq.tune = {
    clock: { rate: 8, maxFrame: 0.05, step: 1 / 60, loadTimeout: 6 },
    start: { probeDelay: 0.45, probes: 3, probeSpeed: 7, trailStep: 1.5, impulse: 1.23, preheatGap: 3 },
    wind: { bands: 14, band: 25, calm: 0.8, hour: 7.2 },
    camera: {
      pixelRatio: 2, ground: 0.265, floor: 108, shortFloor: 82, mapLeft: 0.225, mapLaunch: 0.63,
      width: 430, aspect: 1.4, look: 9, lookMax: 60, high: 10, follow: 6, takeoff: 1.6,
      reveal: 1.8, pullback: 1.6, shake: 7, decay: 2.5,
    },
    art: {
      size: 1.35, minHeight: 94, scoutHeight: 0.255, maxHeight: 205, compact: 620,
      gradient: ['#165781', '#58a7bc', '#ffd69a', '#ff995d'], rim: '#fff3d4', ink: '#172c3e',
      red: '#d93627', sky: '#176383', gold: '#ffba28', green: '#16775e', ground: '#c06838',
      haze: 0.41, mist: 0.36, shade: 0.12, bloom: 0.4, grain: 0.095, vignette: 0.12,
      sunX: 0.76, sunY: 0.255, sunRadius: 62, skyline: 1.47, paperShadow: 0.35,
    },
    cue: { dropCycle: 1.65, beat: 4, badge: 20, cursor: 9, blink: 0.55 },
  };
})(globalThis.HB = globalThis.HB || {});
