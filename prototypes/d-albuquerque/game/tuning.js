// Stellschrauben für Prototyp D. Zeiten in echten Sekunden, Strecken in m, sofern nicht anders angegeben.
// Physikalische Größen des Ballons liegen weiter in src/physics. Keine Korrektur der Geschwindigkeit.
(function (HB) {
  'use strict';
  HB.abq.tune = {
    clock: { rate: 8.5, maxFrame: 0.05, step: 1 / 60, loadTimeout: 6 },
    // Höhenhilfe hält nur die vom Spieler gewählte Stufe. Die Geometrie kennt sie nicht.
    trim: {
      enabled: true, lower: 55, upper: 196, approach: 18, land: -4, extra: 32, limit: 340,
      pulse: 0.13, maxSpeed: 2, slope: 0.05, ahead: 12, margin: 1.2, final: 15.7,
      climbCue: 95, descendOffset: 4, landAt: 107, windChange: 130,
    },
    course: {
      field: { x0: -94, x1: 94 }, target: { x: -345, r: 39 }, pole: { x: 165, h: 17 },
      river: { x0: -1000, x1: -860 }, lines: [{ x0: 555, x1: 695, h: 15 }],
      world: { x0: -1180, x1: 1000 }, plane: { alt: 330, every: 70 },
      chimneys: [-640, -320, -210, 120, 300, 620],
      keyReach: 10, keyUp: 5, keyDown: 5, settle: 7, soft: 2.5,
      sandbags: 3, sandbagKg: 15, trialTurn: 54, trialLand: 88, trialBrake: 0.95,
      marker: { terminal: 7, air: 0.8, drift: 1.5, predictionStep: 0.1, sight: 150, every: 0.055 },
    },
    start: { probeDelay: 0.45, probes: 3, probeSpeed: 7, trailStep: 1.5, impulse: 1.23, preheatGap: 3 },
    wind: { bands: 14, band: 25, calm: 0.8, hour: 7.2, liveCalm: 0.18, fullArrow: 5, streakCount: 19, streakLength: 4, streakLimit: 40, drift: 0.52, fade: 0.8 },
    camera: {
      pixelRatio: 2, shortHeight: 430, ground: 0.283, floor: 104, shortFloor: 86, mapLeft: 0.22, mapLaunch: 0.642,
      width: 432, aspect: 0.76, look: 14, lookMax: 66, lookFraction: 0.15, high: 6,
      altitudeFit: 0.42, zoomLimit: 0.31, follow: 6.1, takeoff: 2.4, focus: 0.10, headroom: 71,
      reveal: 0.66, pullback: 2.15, mapPad: 0.09, reportHeight: 0.49, reportLift: 0.22, shake: 3.1, decay: 2.5,
    },
    // Rückmeldung in Echtzeit. Nur die Auslöser beziehen sich auf Meter und m/s.
    feedback: {
      notice: 2.4, resultDelay: 1.45,
      bump: 1.18, fullBump: 4.2, squash: 0.21, spring: 22, settle: 5.2, flop: 0.55,
      near: 62, danger: 29, descent: 1.65, wire: 12, air: 36, warning: 0.23, pulse: 8,
      nearMiss: 18, bullseye: 6, keyPulse: 5, glint: 0.4, skyTrail: 0.7, fade: 0.15,
      dust: 11, sand: 14, feathers: 8, goal: 47, finale: 82, splash: 47, sparks: 56,
      particles: { reducedDivisor: 4, speed: 43, kick: 12, splash: 20, drag: 0.85, gravity: 69, air: 29,
        lifetime: 0.68, confetti: 1.45, spin: 11, paper: 7, chip: 4, ring: 0.52, reach: 61 },
      score: { objective: 100, marker: 40, landing: 25, soft: 20, bag: 5 },
    },
    world: {
      balloons: 9, plumeSpeed: 1, plumeSpacing: 1.6, plumeLife: 45, flock: 9, scatterEnd: 0.05, scatterX: 30, scatterY: 25,
      pilotTop: 900, pilotBase: 3, trackStep: 1, windBlend: 20, aircraftWait: 25, aircraftSpeed: 9,
      birdX: 300, birdAlt: 70, birdSpeed: -3, aircraftSpread: 40, aircraftJitter: 0.3,
      aircraftHit: 16, cableMargin: 6, envelope: 24, bagTerminal: 25, bagDrag: 0.2, bagSpin: 4,
    },
    forecast: { seconds: 2.8, points: 11, step: 0.125, refresh: 0.066, width: 1.35, minLength: 10, opacity: 0.78 },
    feel: {
      tap: 0.08, bloom: 0.85, expand: 0.018, contract: 0.016, attack: 23, decay: 5.6, pulse: 13,
      breath: 0.15, heatGlow: 0.55, bagPulse: 0.58, flame: 7.7, flicker: 31, flutter: 0.16, hot: 42, range: 40,
      plume: 22, ventFlow: 3.2, bagSize: 8, trimBrightness: 0.52,
    },
    sound: {
      master: 0.54, floor: 0.001, tail: 0.05, buffer: 2,
      fire: { hz: 475, q: 1.22, gain: 0.61, flutter: 0.07, on: 0.018, off: 0.13 },
      gas: { hz: 1800, q: 0.52, gain: 0.105, on: 0.035, off: 0.10 },
      plane: { range: 430, minHz: 80, sweep: 24, cutoff: 360, gain: 0.045, slew: 0.2 },
      // Töne [Start, Ende, Dauer, Welle, Pegel, Verzögerung], Rauschen [Frequenz, Dauer, Pegel, Filter]
      tones: {
        danger: [[117, 92, 0.2, 'sine', 0.25], [104, 85, 0.2, 'sine', 0.16, 0.21]],
        tumble: [[215, 72, 0.32, 'triangle', 0.21], [125, 196, 0.15, 'sine', 0.16, 0.28], [116, 64, 0.41, 'triangle', 0.13, 0.43]],
        lock: [[790, 1060, 0.15, 'sine', 0.09]],
        spark: [[142, 67, 0.24, 'triangle', 0.23]], release: [[810, 430, 0.14, 'sine', 0.055]],
        pibal: [[350, 890, 0.25, 'sine', 0.11]], marker: [[1220, 490, 0.5, 'triangle', 0.08]],
        sandbag: [[176, 75, 0.13, 'triangle', 0.25], [920, 208, 0.42, 'sine', 0.09, 0.06]],
        hit: [[523, 523, 0.2, 'triangle', 0.18], [659, 659, 0.21, 'sine', 0.16, 0.09], [784, 784, 0.42, 'triangle', 0.19, 0.17]],
        miss: [[320, 175, 0.43, 'triangle', 0.15]],
        key: [[1319, 1319, 0.3, 'sine', 0.14], [1976, 1976, 0.55, 'sine', 0.15, 0.08]],
        zap: [[130, 58, 0.54, 'sawtooth', 0.12]], crash: [[410, 80, 0.74, 'triangle', 0.21]],
        birds: [[2280, 3200, 0.09, 'sine', 0.052], [2700, 2200, 0.1, 'sine', 0.04, 0.11]],
        win: [523, 659, 784, 1047].map((f, i) => [f, f, 0.62, 'triangle', 0.18, i * 0.13]),
      },
      noise: {
        spark: [1500, 0.18, 0.29], release: [3150, 0.23, 0.085, 'highpass'],
        sandbag: [2200, 0.105, 0.22], thud: [240, 0.31, 0.52], zap: [4350, 0.5, 0.18, 'highpass'],
        splash: [900, 0.89, 0.55], bump: [340, 0.23, 0.38], crash: [160, 0.9, 0.64],
      },
    },
    // Tiefen im Parallaxemodul. 0 ist die Ebene der Gondel, negative Werte liegen davor.
    landscape: {
      plateHeight: 0.79, summit: 0.265, foot: 0.964, horizon: 0.621, pan: 0.054, rise: 0.17,
      far: 0.82, grove: 0.67, middle: 0.43, salt: 0.25, bank: -0.44, near: -0.88,
      farScale: 0.57, grain: 0.085, reedHeight: 0.067, flat: '#f4e3bb',
      blocks: [[-885,121,22],[-825,167,35],[-785,88,21],[-727,214,31],[-661,134,25],
               [246,94,19],[285,161,29],[327,213,40],[392,139,28],[468,260,32],[532,148,19]],
      groveSeed: 4723, trunkSeed: 78,
    },
    art: {
      size: 1.25, minHeight: 76, scoutHeight: 0.151, maxHeight: 165, compact: 620,
      scoutWidth: 0.208, flightHeight: 0.139, flightWidth: 0.17, heroEnd: 32, flagRate: 6, wingRate: 10,
      paperShadow: 0, rim: '#fff9e7', ink: '#131b28', red: '#da4524', sky: '#326594', gold: '#ffcb5b', green: '#246352',
    },
    cue: {
      ruler: 0.43, base: 0.59, span: 300, windWidth: 18, liftScale: 14, verticalDeadband: 0.045,
      verticalMax: 3, dropCycle: 2.2, leader: 32, compactLeader: 20, cueMargin: 28, windLabel: 0.62,
      aimRadius: 9, firstClimb: 4.8, coast: 0.32, targetFade: 2, liftMargin: 25,
    },
  };
})(globalThis.HB = globalThis.HB || {});
