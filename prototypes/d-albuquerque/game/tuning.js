// Stellschrauben für Prototyp D. Zeiten in echten Sekunden, Strecken in m, sofern nicht anders angegeben.
// Physikalische Größen des Ballons liegen weiter in src/physics. Keine Korrektur der Geschwindigkeit.
(function (HB) {
  'use strict';
  HB.abq.tune = {
    regions: {
      range:6000, open:{feather:.095,spacing:1.55}, maxLayers:160, maxMB:24, axis:90, hour:9, photoWidth:6700,photoDepth:.89,
      places:{
        albuquerque:{name:'Albuquerque',hour:7.2,scene:{}},
        coast:{name:'Kalifornische Küste',hour:14,scene:{
          kind:'coast',clouds:null,lighting:{run:1.04,skew:.073,cast:.51,warmth:.58},horizon:.565,layers:[],sky:['#263e80','#5788b8','#c1ccdf'],
          water:['#56729a','#438da7','#7ab7b2','#ebddb4'],sand:['#ecdfba','#fff1cb','#fff9da'],
          capes:[
            {art:'sur',depth:.969,x:-2530,width:5360,part:.61,opacity:1,edge:true,slope:.156},
            {art:'cape',depth:.918,x:2770,width:2820,opacity:1,edge:true,slope:.20},
            {art:'promontory',depth:.84,x:2020,width:1760,opacity:1,edge:true,slope:.81},
          ],
          tide:{swell:2.9,width:4,tempo:.58,seed:405,glints:734,sparkle:1.9,glimmer:.6,x:.68,span:.36,ray:25},
          mist:{height:285,fade:840},
          headland:.81, surf:.49,shoreBend:.102, boat:.86, sail:61, shorePeriod:332, dunes:['#ead8ad','#d5a77e','#524231'],
        }},
        cappadocia:{name:'Kappadokien',hour:6,scene:{
          kind:'valley',clouds:{pixels:768,rows:86,depth:.981,drift:-.39,banks:[[23,-181,163,432,.53],[55,223,105,259,.4]]},backshore:.578,lighting:{side:-1,run:2.65,skew:.125,cast:.8,warmth:1.17},horizon:.617,sky:['#222648','#ac7080','#ffd695'],
          layers:[
            {art:'mass', depth:.86,width:6490,x:650,opacity:.38,foot:'#a1604d'},
            {art:'tuff', depth:.58,width:2530,crop:.63,x:262,opacity:.93,foot:'#46212a'},
          ],
          scree:{depth:.564,height:27,period:174,phase:1.75,tooth:1.1,sample:3,dye:['#982e18','#581f22','#381b26']},
          sand:['#daa063','#fdd79c','#ffebb9'],dunes:['#e4ad55','#aa4530','#48202a'],
        }},
      },
    },
    // Im Freiflug liegt eine zweite, ungeteilte Aufnahme am Horizont.
    // Bezugslinie im Foto, Fluchtpunkt und Licht sind je nach Ort verschieden.
    evening:{
      depth:.964,start:62,duration:146,stars:184,seed:501,
      places:{
        albuquerque:{art:'rock',axis:.745,cut:.855,center:.551,horizon:.581,side:1,
          zenith:'#132f55',sky:'#669796',foot:['#ec5a13','#f28c39','#ffbd5b'],
          stones:['#87331f','#ba481b','#ffd46f'],bank:['#94321c','#451d27','#201927']},
        coast:{art:'arch',axis:.759,cut:.921,center:.523,horizon:.566,side:1,
          zenith:'#122a55',sky:'#9ebec5',foot:['#405882','#4e97ae','#f5dba1'],
          stones:['#7a5344','#ac8763','#ffe8a6'],bank:['#705043','#382730','#171a2a']},
        cappadocia:{art:'valley',axis:.878,cut:.993,center:.544,horizon:.627,side:-1,
          zenith:'#232a51',sky:'#989e9b',foot:['#27151d','#b75023','#ff9e38'],
          stones:['#5f2523','#993420','#ffc354'],bank:['#511b1c','#301523','#160f20']},
      },
    },
    archive: {step:20, hour:7},
    mornings: [
      {label:'Morgen I'},
      {label:'Morgen II',seed:655,blend:24,offset:12,
        crossing:{alt:330,speed:9,time:38,lead:8,clearance:20},
        dawn:['#233765','#456998','#90aaad','#fce0a6','#f5a871'],
        bands:[[123,-4.3,.24],[216,-1.0,.22],[null,6.45,.32]]},
      {label:'Morgen III',seed:124,blend:19,offset:24,
        dawn:['#2b2863','#695d9f','#ba7596','#ffb77c','#ffe6a9'],
        bands:[[97,-4.75,.31],[161,3.8,.22],[null,-3.3,.26]]},
      // NOAA HRRR, Balloon Fiesta Park, 13 UTC. tools/archive.mjs liest die beiden
      // Säulen ein. Temperatur in K am tiefsten Modellniveau, [m über Grund, m/s Nord].
      {"date":"2023-10-17","label":"17.10.2023","temp":282.922,"north":[[10.189,-2.25],[37.886,-3.419],[86.31,-3.403],[166.111,-0.784],[281.877,3.131],[431.805,4.686],[609.878,4.919],[809.304,2.836],[1029.728,-0.218],[1276.159,-1.366],[1552.106,-1.759],[1859.186,-2.792],[2199.98,-4.262],[2578.833,-2.433]]},
      {"date":"2024-10-13","label":"13.10.2024","temp":286.993,"north":[[10.322,-3.115],[38.351,-5.19],[87.31,-6.978],[167.959,-5.176],[285.16,1.796],[437.2,6.086],[617.765,6.095],[819.662,4.316],[1042.192,3.14],[1290.393,1.806],[1567.597,1.015],[1875.882,0.938],[2217.851,2.58],[2597.049,3.679]]},
    ],
    itinerary: {
      coast:{
        label:'Kalifornien', ceiling:450, probeBands:20, task:'Marker aufs X. Dann zum Wagen.',
        target:{x:470,r:42}, field:{x0:1172,x1:1272}, descentX:635, finalX:1194,
        approachAt:38,
      },
      cappadocia:{
        label:'Kappadokien', task:'Lande beim Wagen auf der anderen Talseite.',
        target:null, field:{x0:435,x1:595}, climbAt:34, upper:335, descentX:674, finalX:573,
      },
    },
    lessons: { height:32, returnSpeed:.6, hz:60, windLead:4.2, dropLead:9, seed:26 },
    // Nahaufnahmen. Nur das Tempo der Vorführung ändert sich, alle Eingriffe
    // und die Flugkurve verwenden dieselben 60 Physikschritte pro Modellsekunde.
    low: {
      launch:1.30, heat:1.10, vent:.45, sample:6, step:.10, minHeatGap:.65,
      flights:{
        salt:{label:'Am Salzsee', task:'Lande zwischen den Windsäcken.', action:'vent', key:'↓',
          tool:'Ventil öffnen', cue:'Wann lässt du heiße Luft ab?', near:14, far:25, rate:2.55,
          span:50, height:63, offset:18, gap:-.1, pole:3.3, graph:3, width:41},
        skim:{label:'Tiefflug', task:'Über den Wall ins Feld.\nBleib unter 5 m.', action:'heat', key:'↑',
          tool:'Heizstoß', cue:'Ein Heizstoß bleibt. Höchstens 5 m.', near:50, far:74, rate:3.4,
          span:107, height:66, offset:25, gap:-.1, pole:4, graph:8, width:144, limit:5,
          bank:{x:-36.5,r:8.5,h:1.62}},
        rescue:{label:'Ein Sandsack', task:'Erreiche das Feld\nmit einem Sandsack.', action:'bag', key:'S',
          tool:'Sack abwerfen', cue:'Wann wirfst du den Sack ab?', near:58, far:68, rate:1.8,
          span:96, height:85, offset:32, gap:-.4, pole:5, graph:20, width:82,
          approach:{altitude:18,vy:-1,vx:-3}},
      },
    },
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
      world: { x0: -1180, x1: 1000 },
      settle: 7, soft: 2.5, impact:4,
      sandbags: 3, sandbagKg: 15, trialTurn: 219, trialLand: 88, trialBrake: 0.95,
      marker: { terminal: 7, air: 0.8, drift: 1.5, predictionStep: 0.1, sight: 150, every: 0.055 },
    },
    start: { initialRate:.25, ramp:4, probeDelay: 0.45, probes: 3, probeSpeed: 7, probeLife: 185, trailStep: 1.5, trailOpacity: 0.78, trailFade: 1.15, impulse: 1.23, preheatGap: 3 },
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
      verticalFollow:.205, fixedFloor:9, floorEase:21, look: 10, lookMax: 55, lookFraction: 0.11, follow: 3.65, hold:3.2, takeoff: 9.4, headroom: 108, compactWidth: 905, compactHeadroom: 144,
      reveal: 0.72, pullback: 3.1, mapPad: 0.145, reportHeight: 0.45, reportLift: 0.246,
      maxEndScale: 0.78, shake: 2.45, decay: 2.5,
    },
    // Rückmeldung in Echtzeit. Nur die Auslöser beziehen sich auf Meter und m/s.
    feedback: {
      edgeLead:13, edgeSpeed:.65,
      aircraft:{width:24,min:46,max:76},
      notice: 2.4, resultDelay: 1.45, fade: 0.15,
      bump: 1.18, fullBump: 4.2, squash: 0.21, spring: 22, settle: 5.2, flop: 0.55,
      near: 62, danger: 29, descent: 1.65, wire: 12, air: 36, warning: 0.23, pulse: 8,
      dust: 11, sand: 14, feathers: 8, splash: 47, sparks: 56,
      particles: { reducedDivisor: 4, speed: 43, kick: 12, splash: 20, drag: 0.85, gravity: 69, air: 29,
        lifetime: 0.68, spin: 11, chip: 4, ring: 0.52, reach: 61 },
      score: { objective: 100, marker: 40, landing: 25, soft: 20, bag: 5 },
    },
    world: {
      pilotTop: 900, pilotBase: 3, trackStep: 1, windBlend: 20,
      cableMargin: 6, envelope: 24, bagTerminal: 25, bagDrag: 0.2, bagSpin: 4,
    },
    trail: {seconds:3.1, interval:.5, opacity:.91, radius:1.75, halo:1.1},
    forecast: { seconds: 2.8, points: 11, step: 0.125, refresh: 0.066, width: 1.35, minLength: 10, opacity: 0.78 },
    recovery: {seconds:120, minSink:.12, width:12, stroke:2, offset:3, sky:'#a6faff', ground:'#005565', contact:'#ae301b'},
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
      air:{hz:295,q:.62,breath:.072,swell:.58,danger:.19,spread:.44},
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
        tumble:[[104,.61,.41,.035,.68],[470,.24,.25,.19,.57],[256,.21,.21,.31,.89]],
        miss:[[185,.32,.21,0,.72],[772,.21,.06,.062,.61]],
        danger:[[209,.37,.22,0,1.1],[255,.23,.14,.12,.83]],
        win:[[1120,.36,.15,0,.9],[660,.44,.2,.11,1.35]],
      },
    },
    // Tiefen im Parallaxemodul. 0 ist die Ebene der Gondel, negative Werte liegen davor.
    plates: { mass:'S1-1' },
    daylight: {
      climb:44, sunrise:16, edgeHeight:81, penumbra:32, length:1.04, indirect:.21,
      start:89, incline:94, radius:7.3, east:168, travel:27, depth:.989, bloom:17, glare:.88, disc:'#fffbd8',
      glints:43, seed:7521, flicker:2.25, reflect:.9,
      sky:'#666bac', twilight:.185, rock:'#aba1c2', floor:'#f0def0', linger:.69, feather:.26,
    },
    light: {side:1, run:2.24, skew:.093, cast:.72, shadow:'#24213a', fadeHeight:187, warmth:1},
    cranes: {
      depth:.956, altitude:3650, origin:4810, speed:203, length:90, start:14, end:61, fade:4,
      formation:[[0,0,1,1],[176,61,.96,3],[334,-58,.93,6],[460,129,.8,2],[510,-96,.87,5],[720,-119,.82,8]],
      hz:.81, lag:.49, sweep:.235, bob:.054, opacity:.58, ink:'#19243a',stroke:.146,minimum:.58,
    },
    localPlates: {
      rock:'game/art/rock.webp',arch:'game/art/arch.webp',valley:'game/art/valley.webp',
      windsock:'game/art/windsock.webp',fire:'game/art/fire.webp',sand:'game/art/sand.webp',
      pickup:'game/art/pickup.webp',propane:'game/art/propane.webp',sleeve:'game/art/sleeve.webp',
      flanke:'game/art/flanke.webp',mesas:'game/art/mesas.webp',tuff:'game/art/tuff.webp',
      sur:'game/art/sur.webp',cape:'game/art/cape.webp',promontory:'game/art/promontory.webp',
      truck:'game/art/truck.webp',freight:'game/art/freight.webp',wheel:'game/art/wheel.webp',front:'game/art/front.webp'},
    landscape: {
      clouds:{
        pixels:960,rows:100,depth:.981,drift:.38,
        banks:[[812,-226,137,360,.60],[831,149,164,287,.69],[419,253,162,200,.29]],
      },
      layers: [],
      horizon:.561, far:.938,
      mesas:{art:'mesas',depth:.965,x:0,width:30500,fade:[.73,.91],foot:'#bc9294'},
      crest:{art:'flanke',landmark:true,depth:.832,x:-360,portraitX:155,width:5100,apron:{span:.26,drop:.69,curve:.38}},
      dawn:['#102d73','#3058a2','#788fc3','#f7be96','#f29958'],
      lakePeriod:1680,grain:.035,
      salt:{seed:82341,span:1890,count:2540,near:-.82,far:.73,mark:13.6,grain:.52,
        opacity:.215,light:'#fff8e0',dark:'#a0664d',highlight:.32},
      margin:{samples:680,coastSpan:1.35,span:.65,tones:10,feather:.095,grain:.036},
      backshore:.824,shore:.69,bankSample:18,shoreBend:.086,
      bend:{drift:310,sweep:102,turn:5.1,join:.012,samples:30,dye:['#6997a5','#719bad','#6994aa','#638ca3','#5a7f9e','#546f93','#455f81','#374e74']},
      bank:{depth:.832,height:164,period:710,phase:1.3,tooth:3.1,sample:7,dye:['#182341','#202b41','#385773']},
      fore:{depth:-.915,height:21,period:149,phase:2.1,tooth:.21,sample:1.4,dye:['#242938','#0e1422','#080e18']},
      bark:'#261b24',trees:[[-565,.29,39,1],[-604,.39,18,-1],[216,.28,31,-1]],
      groveSeed:4723,
    },
    hangar:{
      compact:720,door:.48,floor:.758,mobileFloor:.795,stand:.46,viewX:-.142,
      size:.134,mobileSize:.31,maxHeight:.265,interval:.862,close:30,seed:5513,fibers:1750,
      tones:[[0,'#2b1c29'],[.46,'#653123'],[.61,'#aa4d1f'],[.77,'#ee962d'],[1,'#ffde87']],
    },
    envelope3d: {
      gores:20, segments:6, rows:36, pixels:448, extent:25, margin:.8, seam:.023, stitch:.24, course:6,
      mouth:3.85, middle:15.5, neck:1.28, shoulder:9.1, control:5.7, cap:8.55,
      gravityArm:14, damping:.85, azimuth:.83, elevation:.69, angleStep:.005,
      pressure:.008, flare:.93, lightStep:55, sky:.158, haze:.075, inner:.56, sunGain:1.17, transmission:.36, fill:.57, lightPrecision:96,
      dawnRim:.26, rimPower:3, reflected:.22,
      colors:[[236,62,20],[255,128,24],[255,207,114],[25,52,64],[161,38,24]],
      panels:[0,0,1,2,0,3,3,4,0,1,2,2,0,0,3,3,4,0,1,0],
    },
    fieldLight: {flatten:.32, basket:1.18, contact:4, opacity:.67, shade:'#241527', softness:.48},
    silk: {
      pole:24, sections:4, width:13, band:3.3, min:8, max:26, folds:15, stripes:5,
      relative:2.8, flutter:5.7, bend:1.02, ripple:1.9, tilt:.47, basket:3.6, knot:1.08, arm:2.12,
      ink:'#341f29', white:'#fff4da', red:'#d43813', lit:'#ff651c', dark:'#93381c',
    },
    art: {
      size: 1.25, minHeight: 94, maxHeight: 173, compact: 620,
      flightHeight: 0.207, flightWidth: 0.236, heroEnd: 25, crossSlope:.17, crossStroke:.077,
      rim: '#fff9e7', ink: '#131b28', red: '#da4524', sky: '#326594', gold: '#ffcb5b', green: '#246352',
    },
    instruments: {
      top:68, smallTop:94, tapColumn:82, targetGap:22, settled:2, fineStep:14, shoreGap:8, amberInk:'#853417', lightShadow:'#fff4d7',
      ruler: 0.43, base: 0.59, span: 300, windWidth: 18, liftScale: 14, verticalDeadband: 0.045,
      verticalMax: 3, separation: 15, leader: 32, compactLeader: 20, cueMargin: 28,
      lineWidth: 1.4, darkThreshold: 4, minTicks: 1,
      targetColor:'#dd3015', targetWidth:12, targetHeight:4, targetStroke:2.8, aimRadius: 9, sightFrom: 8, sightFade: 7, coast: 0.32,
    },
  };
})(globalThis.HB = globalThis.HB || {});
