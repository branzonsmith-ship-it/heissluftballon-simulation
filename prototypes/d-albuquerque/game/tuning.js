// Stellschrauben für das Spielgefühl. Zeiten in Bildschirmsekunden, außer bei *Sim (s).
// Physik, Masse und Windprofil bleiben Sache der Simulation bzw. der Strecke.
(function (HB) {
  'use strict';
  HB.abq = HB.abq || {};
  HB.abq.tuning = {
    timeScale: 6, maxFrame: 0.05, maxDpr: 2, startHour: 7.2,
    launch: { pilotDelay: 0.55, pulseSim: 8.6, scoutSpeed: 2.4, pilotLimit: 3, pilotRise: 4, trailSim: 2.5 },
    route: {
      field: {x0:-98,x1:101}, target: {x:-320,r:44,center:9},
      pole: {x:127,h:35,rx:23,ry:17}, plane: {alt:425,every:70},
      soft: 2.5, settleSim: 6, poleCenter: 0.45,
    },
    lesson: {
      lead: 0.63, pulseRate: 0.36, climbAt: -300, climbCeiling: 110, climbNet: 80, climbLimitSim: 20,
      ventSim: 3, brakeHeight: 125, brakeSim: 15.8, cueHeight: 155,
      previewStep: 0.125, lookSim: 225, refreshSim: 0.62, markerLimitSim: 110,
      demoReaction: 0.54, showAim: 190,
    },
    camera: {
      startX: 0.69, targetX: 0.19, floor: 0.74, phoneFloor: 0.71, phoneWidth: 620,
      flightWidth: 410, portraitWidth: 248, follow: 4.8, zoomTime: 1.22,
      maxScaleHeight: 133, reveal: 0.13, riseLead: 3.2, easeZoom: 3.3, pullOut: 0.22,
      anchorMin: 0.38, groundSafe: 0.729, span: 140, minZoom: 0.43, holdDrop: 0.69,
      lead: 11, leadMax: 54, lift: 8, endWait: 0.7, endEase: 1.4,
      playerScale: 1.55, heroHeight: 0.235, heroMin: 84, heroMax: 208, flightMin: 75,
    },
    preview: { seconds: 3.25, samples: 18, width: 3, minLength: 13, arrow: 9, alpha: 0.88 },
    flame: {
      attack: 23, release: 4.8, breathe: 0.038, pulse: 5.2, flicker: 31,
      glow: 0.86, plume: 9.5, ventHeight: 8, ventRate: 2, ventOpacity: 0.92, recoil: 0.09, settle: 5.6,
    },
    sound: {
      volume: 0.55, roar: 0.7, low: 0.34, hiss: 0.11, air: 0.08, cue: 0.11, shift: 0.095,
      ignition: 0.25, attack: 0.018, release: 0.12, ignitionTime: 0.22,
      burnerHz: 580, ventHz: 2200, lowHz: 120, planeRange: 440, planeLow: 80, planeRise: 20, planeRamp: 0.2,
      flutter: 21, roughness: 0.05, ventQ: 0.5, lowQ: 0.8, burnerQ: 1.2,
      notes: [392,587], shiftTime: 0.5, shiftGap: 0.17, cueNotes: [784,1047],
      cueTime: 0.2, cueGap: 0.1, fireNoise: 1200, pitch: [155,54],
      // Töne [Startfrequenz, Ziel, Dauer, Welle, Pegel, Verzögerung].
      tones: {
        pibal: [[300,900,0.25,'sine',0.15]],
        sandbag: [[670,108,0.42,'triangle',0.15]],
        marker: [[1400,600,0.6,'triangle',0.08]],
        miss: [[300,180,0.4,'triangle',0.15]],
        zap: [[120,60,0.6,'sawtooth',0.2]],
        splash: [[480,90,0.38,'triangle',0.13],[320,1050,0.25,'sine',0.09,0.31]],
        crash: [[400,80,0.8,'sawtooth',0.12]],
        bump: [[120,48,0.22,'sine',0.22]],
      },
      noise: {
        sandbag:[1100,0.12,0.36], thud:[200,0.25,0.5], zap:[4000,0.6,0.4,'highpass'],
        splash:[900,0.9,0.6], bump:[300,0.2,0.35], crash:[150,0.8,0.6], launch:[500,0.8,0.25],
      },
      bells: { hit:[523,659,784], key:[784,1175,1568], win:[523,659,784,1047,1568] },
      bellGain: 0.17, bellGap: 0.085, bellTail: 0.52, harmonic: 0.29,
      flock: 4, chirp: 0.055, beat: 0.15, beatLength: 0.18,
    },
    cues: {
      keySize: 12, flagSize: 14,
      base: 0.653, rung: 18, rungRatio: 0.03, calm: 0.7,
      deadzone: 0.09, riseScale: 13, minArrow: 12, maxArrow: 32, windLength: 27,
      ribbonRate: 0.52, ribbonShift: 33, ribbonFall: 65, bob: 3, bobHz: 4, wisps: 21, wispAlpha: 0.62, wispLength: 4.8,
    },
    feedback: {
      bumpSpeed: 1.6, bumpFull: 4, shakePx: 12, shakeDecay: 2.85, shakeHz: 65,
      crashRate: 28, crashTilt: 0.39, crashTwist: 0.16, hatTime: 1.22, hatRise: 60, hatDrift: 91,
      sparkSpeed: 21, speed: 15, particles: 48, bags: 12, feathers: 7,
      gravity: 22, flutter: 6, fade: 1.25, confettiFade: 0.68, sparkFall: 1.75, minSpeed: 4, splash: 6, drag: 0.4,
      pulseTime: 0.64, pulseSize: 64, pickupTime: 0.55, pickupArc: 48,
      captionTime: 2.15, stampTime: 1.1, verdict: 1.42, cheer: 2, winCheer: 3,
      tensionRadius: 94, dangerHeight: 30, warningMin: 0.19, beat: 0.62,
      crashTime: 0.38, warningPulse: 8.5, maxVignette: 0.16,
    },
    print: { grain: 0.18, vignette: 0.14, foil: 0.075, traffic: 7, trafficFade: 0.42 },
  };
})(globalThis.HB = globalThis.HB || {});
