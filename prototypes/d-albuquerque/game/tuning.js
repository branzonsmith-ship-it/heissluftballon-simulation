// Stellschrauben für Prototyp D. Zeiten in echten Sekunden, Strecken in m, sofern nicht anders angegeben.
// Physikalische Größen des Ballons liegen weiter in src/physics. Keine Korrektur der Geschwindigkeit.
(function (HB) {
  'use strict';
  HB.abq.tune = {
    regions: {
      range:6000, maxLayers:160, maxMB:24, axis:90, hour:9, photoWidth:6700,photoDepth:.89,
      places:{
        albuquerque:{name:'Albuquerque',hour:7.2,scene:{}},
        coast:{name:'Kalifornische Küste',hour:14,scene:{
          kind:'coast',lighting:{run:1.04,skew:.073,cast:.51,warmth:.58},horizon:.565,layers:[],sky:['#263e80','#5788b8','#c1ccdf'],
          water:['#56729a','#438da7','#7ab7b2','#ebddb4'],sand:['#ecdfba','#fff1cb','#fff9da'],
          capes:[
            {art:'sur',depth:.964,x:-3330,width:8070,opacity:.66,edge:true},
            {art:'mist',depth:.93,x:515,width:3710,opacity:.83,edge:true},
            {art:'cape',depth:.891,x:1390,width:1840,opacity:.98,edge:true},
            {art:'promontory',depth:.836,x:2270,width:1570,opacity:1,edge:true},
          ],
          tide:{swell:2.9,width:4,tempo:.58,seed:405,glints:734,sparkle:1.9,glimmer:.6,x:.68,span:.36,ray:25},
          mist:{height:285,fade:840},
          headland:.81, surf:.49,shoreBend:.102, boat:.86, sail:61, shorePeriod:332, dunes:['#ead8ad','#d5a77e','#524231'],
        }},
        cappadocia:{name:'Kappadokien',hour:6,scene:{
          kind:'valley',backshore:.578,lighting:{side:-1,run:2.65,skew:.125,cast:.8,warmth:1.17},horizon:.617,sky:['#222648','#ac7080','#ffd695'],
          layers:[
            {art:'mass', depth:.86,width:5410,x:490,opacity:.59,foot:'#a1604d'},
            {art:'tuff', depth:.675,width:2430,crop:.78,x:-130,opacity:1,mirror:true,foot:'#57281f'},
            {art:'needles',depth:.58,width:1430,crop:.93,x:63,opacity:1,mirror:true,foot:'#39252a'},
          ],
          sand:['#daa063','#fdd79c','#ffebb9'],dunes:['#e4ad55','#aa4530','#48202a'],
        }},
      },
    },
    mornings: [
      {label:'Morgen I'},
      {label:'Morgen II',seed:655,blend:24,offset:12,
        dawn:['#233765','#456998','#90aaad','#fce0a6','#f5a871'],
        bands:[[123,-4.3,.24],[216,-1.0,.22],[null,6.45,.32]]},
      {label:'Morgen III',seed:124,blend:19,offset:24,
        dawn:['#2b2863','#695d9f','#ba7596','#ffb77c','#ffe6a9'],
        bands:[[97,-4.75,.31],[161,3.8,.22],[null,-3.3,.26]]},
    ],
    itinerary: {
      coast:{
        label:'Kalifornien', task:'Marker aufs X. Dann zum Wagen.',
        target:{x:470,r:42}, field:{x0:1172,x1:1272}, descentX:635, finalX:1194,
        approachAt:38,
      },
      cappadocia:{
        label:'Kappadokien', task:'Lande beim Wagen auf der anderen Talseite.',
        target:null, field:{x0:435,x1:595}, climbAt:34, upper:335, descentX:674, finalX:573,
      },
    },
    lessons: { height:32, returnSpeed:.6, hz:60, windLead:4.2, dropLead:9, seed:26 },
    clock: { rate: 8.5, maxFrame: 0.05, step: 1 / 60, loadTimeout: 6 },
    // Höhenhilfe hält nur die vom Spieler gewählte Stufe. Die Geometrie kennt sie nicht.
    trim: {
      enabled: true, lower: 55, upper: 196, approach: 18, land: -4, steps:[125,196,265,335], limit:340, groundSnap:9, snap:5,
      pulse: 0.13, maxSpeed: 2, slope: 0.05, ahead: 12, margin: 1.2, final: 15.7,
      climbCue: 95, landAt: 107, windChange: 130,
    },
    plan: {
      peek:2.5, peekLength:11, control:1/30, physics:1/15, sample:.2, min:2, max:52, initial:14, pins:6,
      left:-770, right:590, margin:105, width:870, freeWidth:710, grid:100,
      point:4, spacing:148, arrow:4.2, speed:1, head:3.5, fade:.43,
      ink:'#07152c', gold:'#ffdc84', chalk:'#fafff7', field:'#b6f3eb',
      overlay:.70, line:2, dash:[5,5], alpha:.71, glint:1.55,
    },
    course: {
      field: { x0: -94, x1: 94 }, target: { x: -345, r: 39 }, descentX:169, returnSpeed:.6,
      river: { x0: -1000, x1: -860 }, lines: [],
      world: { x0: -1180, x1: 1000 }, plane: { alt: 330, every: 70 },
      settle: 7, soft: 2.5,
      sandbags: 3, sandbagKg: 15, trialTurn: 219, trialLand: 88, trialBrake: 0.95,
      marker: { terminal: 7, air: 0.8, drift: 1.5, predictionStep: 0.1, sight: 150, every: 0.055 },
    },
    start: { probeDelay: 0.45, probes: 3, probeSpeed: 7, probeLife: 185, trailStep: 1.5, trailOpacity: 0.78, trailFade: 1.15, impulse: 1.23, preheatGap: 3 },
    flow:{spacing:143, jitter:8, rate:1.55, tail:1.52, head:1.15, stroke:.92, near:.68, scout:.65, opacity:.34},
    survey: {
      hold:5.8, appear:.22, fade:1.2, spread:.92, step:136, minWidth:100, stagger:.618, stride:2, margin:74,
      stroke:1.1, baseLength:7, length:4.7, maxLength:49, head:3.3, point:1.5, opacity:.57,
      wind:'#fffce8', outline:'#162342', blur:2, trace:'#ffd47e', traceOpacity:.91,
      routeWidth:1.6, dash:[5,4], fix:4.5, minGap:.8,
    },
    wind: { bands: 15, band: 25, calm: 0.8, hour: 7.2, liveCalm: 0.18, fullArrow: 5 },
    camera: {
      pixelRatio: 2, shortHeight: 430, ground: 0.243, floor: 92, shortFloor: 75,
      width: 666, height: 399, aspect: 0.72, mapLaunch: 0.658,
      verticalFollow:.205, look: 10, lookMax: 55, lookFraction: 0.11, follow: 3.65, hold:3.2, takeoff: 9.4, headroom: 44,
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
      tap: 0.08, bloom: 0.85, attack: 23, decay: 5.6, pulse: 13,
      breath: 0.15, heatGlow: 0.24, bagPulse: 0.58, flame: 7.7, flicker: 31, flutter: 0.16, hot: 42, range: 40,
      plume: 22, ventFlow: 3.2, bagSize: 8, trimBrightness: 0.52,
    },
    replay: {
      hz: 30, rate: 4, limit: 9000, note: 6, gap: 0.32, hold: 0.44, path: 1.65,
      stroke: '#fffce7', shadow: '#151831', alpha: 0.58,
    },
    car: {
      park:26,drop:1.85,width:32,stop:.95,wait:.32,drive:2.1,
      source:602,height:280, radius:43, wheels:[['wheel',177.5,241,28.5],['front',512.5,238.5,29]],
      pivotX:186,pivotY:153,beat:13,road:5,decay:3.3,swing:.068,shock:11,
    },
    sound: {
      master:.60, floor:.0002, tail:.042, buffer:5, maxMB:32, attack:.004,
      fire:{hz:292,q:.72,gain:.62,flutter:.08,on:.018,off:.135},
      gas:{hz:1770,q:.47,gain:.082,on:.052,off:.16},
      plane:{range:430,hz:91,q:1.55,gain:.17,slew:.38},
      air:{hz:344,q:.62,breath:.11,swell:.58,danger:.21,spread:.44},
      samples:{music:.46,burner:.62,vent:.48,drop:.54,landing:.62},
      music:{fade:1.35,enter:1.9,exit:.47,preview:.24},
      // Kurze Materialgeräusche. Frequenz, Dauer, Pegel, Versatz und Filtergüte.
      hits:{
        spark:[[1460,.057,.37,0,.76],[164,.34,.68,.021,.88]],
        release:[[2600,.17,.092,0,.5]], pibal:[[1050,.21,.066,0,.67]],
        sandbag:[[1500,.28,.18,0,.73],[235,.26,.56,.047,.55]],
        thud:[[150,.28,.56,0,.55],[830,.34,.12,.038,.72]],
        marker:[[1270,.135,.18,0,1.1]],
        hit:[[280,.29,.45,0,1],[1440,.26,.13,.033,.6]],
        zap:[[4300,.16,.25,0,.58]], crash:[[162,.73,.68,0,.7]],
        splash:[[840,.99,.42,0,.46],[1825,.59,.2,.11,.73]],
        bump:[[135,.34,.78,0,.58],[474,.18,.38,.07,1.3],[1175,.42,.12,.105,1.3]],
        win:[[1120,.36,.15,0,.9],[660,.44,.2,.11,1.35]],
      },
    },
    // Tiefen im Parallaxemodul. 0 ist die Ebene der Gondel, negative Werte liegen davor.
    plates: { mesa:'S3-3', brush:'S5-1', mass:'S1-1' },
    daylight: {
      climb:44, sunrise:16, edgeHeight:81, penumbra:32, length:1.04, indirect:.21,
      start:.094, incline:.286, radius:.020, east:.84, travel:.064, bloom:19, glare:1, disc:'#fffbd8',
      glints:71, seed:7521, flicker:2.25, reflect:.9,
      sky:'#666bac', twilight:.34, rock:'#a897bb', floor:'#e0d9fa', linger:.69, feather:.26,
    },
    light: {side:1, run:2.24, skew:.093, cast:.72, shadow:'#24213a', fadeHeight:187, warmth:1},
    cranes: {
      depth:.63, altitude:264, origin:727, speed:53, length:41, start:21, end:62, fade:3,
      formation:[[0,0,1,1],[55,17,.89,3],[87,-12,.93,6],[133,26,.8,2],[146,-27,.87,5],[191,-37,.82,8]],
      hz:1.55, lag:.49, angle:.43, elevation:.22, sweep:1.02, bob:.026, opacity:.84, far:.76,
      rootX:96, rootY:15, pivot:26, joint:39,
    },
    localPlates: {
      cottonwood:'game/art/cottonwood.webp',needles:'game/art/needles.webp',
      sandia:'game/art/sandia.webp',bosque:'game/art/bosque.webp',tuff:'game/art/tuff.webp',
      sur:'game/art/sur.webp',mist:'game/art/mist.webp',cape:'game/art/cape.webp',promontory:'game/art/promontory.webp',
      crane:'game/art/crane.webp',wing:'game/art/wing.webp',truck:'game/art/truck.webp',freight:'game/art/freight.webp',wheel:'game/art/wheel.webp',front:'game/art/front.webp',hill:'game/art/hill.webp',cirrus:'game/art/cirrus.webp'},
    landscape: {
      clouds:[[.972,.715,.416,.4,.06,.65],[.958,.897,.397,.194,.028,.37],[.982,.143,.465,.179,.023,.24]],
      layers: [
        {art:'mesa', depth:.873, width:2450,crop:.61, x:1114, opacity:.41, foot:'#563337'},
        {art:'hill', depth:.82, width:3010,crop:.57, x:760, opacity:1, mirror:true,foot:'#2e2634'},
        {art:'brush', depth:-.73, width:364, x:38, opacity:.89, foot:'#141416'},
      ],
      horizon:.561, far:.938,
      crest:{art:'sandia',depth:.938,x:90,width:13150,crop:.76,foot:'#1d335b'},
      dawn:['#102d73','#3058a2','#788fc3','#f7be96','#f29958'],
      woodWidth:521, woodHeight:44, foliage:.89, lakePeriod:1560, ridgePeriod:139, grassPeriod:271,
      bank:-.26, near:-.87, reedHeight:14, grain:.048,
      backshore:.80, grove:.562, shore:.602, bankSample:11, shoreBend:.104,
      trees:[[.38,398,13]],
      root:.54, trunkWeight:.028, canopyDepth:.049, canopyWidth:.18, canopyShade:.67,
      stands:[
        [.34,[[-622,19,1],[-585,31,-1],[-564,15,-1],[-202,29,1],[236,23,-1],[661,18,1]]],
        [.13,[[-502,32,1],[-478,19,-1],[346,29,1],[365,17,-1],[960,26,-1]]],
      ],
      groveSeed:4723, trunkSeed:78,
    },
    envelope3d: {
      gores:20, segments:6, rows:36, pixels:256, extent:25, margin:.8, seam:.023, stitch:.24, course:6,
      mouth:3.85, middle:15.5, neck:1.28, shoulder:9.1, control:5.7, cap:8.55,
      gravityArm:14, damping:.85, azimuth:.83, elevation:.69, angleStep:.005,
      pressure:.008, flare:.93, lightStep:55, sky:.135, haze:.075, inner:.56, sunGain:1.17, transmission:.36, fill:.41, lightPrecision:96,
      colors:[[236,62,20],[255,128,24],[255,207,114],[25,52,64],[161,38,24]],
      panels:[0,0,1,2,0,3,3,4,0,1,2,2,0,0,3,3,4,0,1,0],
    },
    art: {
      size: 1.25, minHeight: 82, maxHeight: 146, compact: 620,
      flightHeight: 0.175, flightWidth: 0.21, heroEnd: 25, flagRate: 6, poleHeight:8, flag:10, minFlag:5, maxFlag:19, crossSlope:.17, crossStroke:.077,
      rim: '#fff9e7', ink: '#131b28', red: '#da4524', sky: '#326594', gold: '#ffcb5b', green: '#246352',
    },
    instruments: {
      ruler: 0.43, base: 0.59, span: 300, windWidth: 18, liftScale: 14, verticalDeadband: 0.045,
      verticalMax: 3, dropCycle: 2.2, leader: 32, compactLeader: 20, cueMargin: 28, windOffset: 23, arrowScale: 1.72,
      lineWidth: 1.4, darkThreshold: 4, minTicks: 1,
      targetColor:'#dd3015', targetWidth:12, targetHeight:4, targetStroke:2.8, aimRadius: 9, firstClimb: 4.8, coast: 0.32,
    },
  };
})(globalThis.HB = globalThis.HB || {});
