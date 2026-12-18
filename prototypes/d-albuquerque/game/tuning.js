// Stellschrauben für Prototyp D. Zeiten in echten Sekunden, Strecken in m, sofern nicht anders angegeben.
// Physikalische Größen des Ballons liegen weiter in src/physics. Keine Korrektur der Geschwindigkeit.
(function (HB) {
  'use strict';
  HB.abq.tune = {
    regions: {
      range:6000, maxLayers:160, maxMB:24, axis:90, hour:9, photoPan:.13,
      places:{
        albuquerque:{name:'Albuquerque',hour:7.2,scene:{}},
        coast:{name:'Kalifornische Küste',hour:14,scene:{
          kind:'coast',horizon:.565,blocks:[],layers:[],sky:['#263e80','#5788b8','#c1ccdf'],
          water:['#56729a','#438da7','#7ab7b2','#ebddb4'],sand:['#ecdfba','#fff1cb','#fff9da'],
          headland:.81, surf:.43, boat:.74, sail:15, shorePeriod:234, dunes:['#ead8ad','#d5a77e','#524231'],
        }},
        cappadocia:{name:'Kappadokien',hour:6,scene:{
          kind:'valley',horizon:.617,blocks:[],sky:['#222648','#ac7080','#ffd695'],
          layers:[{art:'mass', depth:.85,width:1120,height:163,x:109,base:0,opacity:.66,foot:'#4c2b43'}],
          breaks:.31, cones:[[.66,67,118,'#bb6f64','#7d4752'],[.46,49,82,'#ffb566','#713841']],
          sand:['#daa063','#fdd79c','#ffebb9'],dunes:['#e4ad55','#aa4530','#48202a'],
        }},
      },
    },
    lessons: { height:32, returnSpeed:.6, hz:60, windLead:4.2, dropLead:9, seed:26 },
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
      keyReach: 10, keyUp: 5, keyDown: 5, settle: 7, soft: 2.5,
      sandbags: 3, sandbagKg: 15, trialTurn: 54, trialLand: 88, trialBrake: 0.95,
      marker: { terminal: 7, air: 0.8, drift: 1.5, predictionStep: 0.1, sight: 150, every: 0.055 },
    },
    start: { probeDelay: 0.45, probes: 3, probeSpeed: 7, trailStep: 1.5, trailOpacity: 0.78, trailFade: 1.15, impulse: 1.23, preheatGap: 3 },
    survey: {
      hold:5.8, appear:.22, fade:1.2, spread:.92, step:136, minWidth:100, stagger:.618, stride:2, margin:74,
      stroke:1.1, baseLength:7, length:4.7, maxLength:49, head:3.3, point:1.5, opacity:.57,
      wind:'#fffce8', outline:'#162342', blur:2, trace:'#ffd47e', traceOpacity:.91,
      routeWidth:1.6, dash:[5,4], fix:4.5, minGap:.8,
    },
    wind: { bands: 14, band: 25, calm: 0.8, hour: 7.2, liveCalm: 0.18, fullArrow: 5 },
    camera: {
      pixelRatio: 2, shortHeight: 430, ground: 0.243, floor: 92, shortFloor: 75,
      width: 666, height: 399, aspect: 0.72, mapLaunch: 0.658,
      look: 13, lookMax: 64, lookFraction: 0.12, follow: 4.3, takeoff: 5.4, headroom: 44,
      reveal: 0.72, pullback: 3.1, mapPad: 0.145, reportHeight: 0.45, reportLift: 0.246,
      maxEndScale: 0.78, shake: 2.45, decay: 2.5,
    },
    // Rückmeldung in Echtzeit. Nur die Auslöser beziehen sich auf Meter und m/s.
    feedback: {
      notice: 2.4, resultDelay: 1.45, fade: 0.15,
      bump: 1.18, fullBump: 4.2, squash: 0.21, spring: 22, settle: 5.2, flop: 0.55,
      near: 62, danger: 29, descent: 1.65, wire: 12, air: 36, warning: 0.23, pulse: 8,
      dust: 11, sand: 14, feathers: 8, splash: 47, sparks: 56,
      particles: { reducedDivisor: 4, speed: 43, kick: 12, splash: 20, drag: 0.85, gravity: 69, air: 29,
        lifetime: 0.68, spin: 11, chip: 4, ring: 0.52, reach: 61 },
      score: { objective: 100, marker: 40, landing: 25, soft: 20, bag: 5 },
    },
    world: {
      pilotTop: 900, pilotBase: 3, trackStep: 1, windBlend: 20, aircraftWait: 25, aircraftSpeed: 9,
      aircraftSpread: 40, aircraftJitter: 0.3,
      aircraftHit: 16, cableMargin: 6, envelope: 24, bagTerminal: 25, bagDrag: 0.2, bagSpin: 4,
    },
    forecast: { seconds: 2.8, points: 11, step: 0.125, refresh: 0.066, width: 1.35, minLength: 10, opacity: 0.78 },
    feel: {
      tap: 0.08, bloom: 0.85, expand: 0.018, contract: 0.016, attack: 23, decay: 5.6, pulse: 13,
      breath: 0.15, heatGlow: 0.24, bagPulse: 0.58, flame: 7.7, flicker: 31, flutter: 0.16, hot: 42, range: 40,
      plume: 22, ventFlow: 3.2, bagSize: 8, trimBrightness: 0.52,
    },
    replay: {
      hz: 30, rate: 4, limit: 9000, note: 6, gap: 0.32, hold: 0.44, hero: 45, path: 1.65,
      stroke: '#fffce7', shadow: '#151831', alpha: 0.58,
    },
    car: {
      wait:.72, beat:.36, flash:.17, drop:7, min:.51, max:1.75, size:.72,
      retract:.36, hatch:.62, probeWait:1.08, probeRate:5.2, step:2, probeRadius:5.7,
    },
    sound: {
      master: 0.54, floor: 0.001, tail: 0.05, buffer: 2,
      fire: { hz: 365, q: 1.12, gain: 0.51, flutter: 0.05, on: 0.018, off: 0.13 },
      gas: { hz: 1800, q: 0.52, gain: 0.076, on: 0.035, off: 0.10 },
      plane: { range: 430, minHz: 80, sweep: 24, cutoff: 360, gain: 0.045, slew: 0.2 },
      air: {
        swell: 0.43, first: 0.15, fade: 2.8, lift: 5.2, level: 0.09, breath: 0.033,
        detune: 0.002, spread: 0.48, soft: 0.14, partial: 0.105, sustain: 0.27,
        low: [110,164.81,246.94,329.63,220,146.83],
        high: [164.81,246.94,369.99,293.66,493.88,220],
        intervals: [4.6,7.3,6.1,8.2,3.8,9.1,5.2],
        danger: 0.072, swellHz: 64, rumbleHz: 154,
      },
      // Töne [Start, Ende, Dauer, Welle, Pegel, Verzögerung], Rauschen [Frequenz, Dauer, Pegel, Filter]
      tones: {
        danger: [[93,80,.72,'sine',.085]],
        tumble: [[127,67,.4,'sine',.15]],
        lock: [[493.88,493.88,.8,'sine',.056]],
        spark: [[100,61,.19,'sine',.16]], release: [[510,402,.11,'sine',.036]],
        pibal: [[329.63,329.63,1.3,'sine',.071]], marker: [[970,600,.28,'sine',.034]],
        sandbag: [[154,71,.22,'sine',.23]],
        hit: [[329.63,329.63,2.1,'sine',.12],[493.88,493.88,2.7,'sine',.067,.095]],
        miss: [[203,144,.29,'sine',.06]],
        key: [0,.34].flatMap(d=>[[392,386,.18,'triangle',.13,d],[493,486,.18,'triangle',.082,d]]),
        zap: [[130,58,.41,'sawtooth',.09]], crash: [[140,80,.5,'triangle',.12]],
        win: [[110,110,5.4,'sine',.11],[164.81,164.81,6.5,'sine',.078,.17],[246.94,246.94,5.6,'sine',.06,.74]],
      },
      noise: {
        key: [990,.068,.37,'bandpass'], marker: [700,.1,.11],
        spark: [1500, 0.18, 0.29], release: [3150, 0.23, 0.085, 'highpass'],
        sandbag: [2200, 0.105, 0.22], thud: [240, 0.31, 0.52], zap: [4350, 0.5, 0.18, 'highpass'],
        splash: [900, 0.89, 0.55], bump: [340, 0.23, 0.38], crash: [160, 0.9, 0.64],
      },
    },
    // Tiefen im Parallaxemodul. 0 ist die Ebene der Gondel, negative Werte liegen davor.
    plates: { fabric:'balloon', mesa:'S3-3', adobe:'S4-4', brush:'S5-1', mass:'S1-1' },
    landscape: {
      layers: [
        {art:'mesa', depth:.72, width:752, height:63, x:283, base:.018, opacity:.78, foot:'#352022'},
        {art:'adobe', depth:.24, width:223, x:-105, base:-.055, gap:3.8, opacity:1},
        {art:'brush', depth:-.41, width:452, height:47, x:67, base:2.52, opacity:.94, foot:'#141416'},
      ],
      plateHeight: 0.79, summit: 0.265, foot: 0.964, horizon: 0.621, rise: 0.17,
      woodWidth: 680, lakePeriod: 980, ridgePeriod: 167, grassPeriod: 353,
      far: 0.82, grove: 0.67, middle: 0.43, salt: 0.25, bank: -0.44, near: -0.88,
      farScale: 0.57, grain: 0.085, reedHeight: 0.067, flat: '#f4e3bb',
      blocks: [[416,92,16],[462,169,28],[526,211,38],[590,117,19],[643,276,43],[699,204,22]],
      groveSeed: 4723, trunkSeed: 78,
    },
    art: {
      size: 1.25, minHeight: 82, maxHeight: 146, compact: 620,
      flightHeight: 0.175, flightWidth: 0.21, heroEnd: 35, flagRate: 6,
      rim: '#fff9e7', ink: '#131b28', red: '#da4524', sky: '#326594', gold: '#ffcb5b', green: '#246352',
    },
    cue: {
      ruler: 0.43, base: 0.59, span: 300, windWidth: 18, liftScale: 14, verticalDeadband: 0.045,
      verticalMax: 3, dropCycle: 2.2, leader: 32, compactLeader: 20, cueMargin: 28, windOffset: 23, arrowScale: 1.72,
      lineWidth: 1.4, darkThreshold: 4, minTicks: 1,
      aimRadius: 9, firstClimb: 4.8, coast: 0.32,
    },
  };
})(globalThis.HB = globalThis.HB || {});
