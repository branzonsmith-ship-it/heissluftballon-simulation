// Filmzeit in Sekunden. Strecken in Metern. Ein Versuch mit voller Hülle beginnt bei 19,5 s.
globalThis.BoardSettings={
  width:1600,height:690, horizon:.63, floor:.8, reserve:1.15,
  travelPan:.74, farPan:.00025, fieldWidth:88, car:5.75, carX:.702, basketX:-12.5,
  ribbon:2.55, light:2.05, seed:42, grain:.048, accent:'#ad341e',
  run:30, windRun:12, weightRun:10, liftRate:6, stand:19.5, cut:21,
  pulse:3, timeScale:2, stills:[3.7,9.3,15.2,20.55,23.9,29.8],
  listening:[.15,5.55,9.8,15.8,20.6,23.85]
};

// Auftakt 09. Ein Druck löst einen vergleichbaren Heizstoß aus.
// Masse in kg, Zeit in s, alle Kamerawerte betreffen nur die Abbildung.
globalThis.TakeSettings = {
  width:1600,height:800, maxPixels:3200, seed:918, grain:.073,
  startTemp:56, standardTanks:2, tankKg:25, burnSeconds:3, rate:3,
  endHeight:3.4, endDrift:35, maxFrame:.08,
  loadCut:.51, buckleRate:14, buckleFrequency:30,strapPull:14, settle:2.4, driveFrom:2.15, driveTail:.48, driveSpeed:1,
  camera:{road:39,roadStop:.594,span:94,stop:.75,launch:.611,ground:.785,horizon:.642,pan:.73,skyRate:.025,
    mountain:1.04, longShadow:1.93, light:1, yaw:-.24, diagonal:.065, foreshortening:.118},
  glass:{positions:[375,1225],mounts:[672,928],base:584,seated:471,height:298,
    radius:79, basket:[498,157,1102,550],snap:.15, drag:5, lift:12, lean:.035},
  sound:{level:.33,grain:1.5,bolt:.23,seat:.126,fire:.19,tick:.055,tail:.07,
    clickHz:1370,bodyHz:138,burnHz:239,attack:.009, motor:.05, idle:43},
  glow:.61, falloff:.18, flame:.09, flutter:27, fabricPixels:600,
  gores:[0,0,1,1,0,4,4,0,1,1,0,0,1,1,0,4,4,0,1,1],
};

// 10 · Tiefen als Abstand zur Kamera in Einheiten des Startplatz-Abstands.
// Nur die Projektion nutzt diese Werte. Das Flugmodell kennt keine Kamera.
globalThis.RidgeSettings={
  width:1600,height:800,span:88,horizon:.65,ground:.805,overscan:1.155,
  sources:[['mesas',38],['flanke',4.8]],
  travel:14,proofTime:7,seat:.64,track:.66,crane:.19,tilt:.16,
  salt:{count:2350,marks:23,contrast:.16},
};

// Atmosphärische Modellprobe. Geometrische Höhe über Meer, SI-Einheiten.
// KABQ 5354,9 ft als Bezugsniveau. Die übrigen Werte definieren die Spielaufgabe.
globalThis.SoundingSettings={
  site:5354.9*.3048,goal:33000,timeLimit:7200,diameterLimit:7,
  instrument:.92,drag:.5,massFactor:.5,step:.15,min:1.15,max:2.05,
  initial:1.70,increment:.01,speedup:580,tapeHeight:38000,frameLimit:.09,
  burstSeconds:.68,grain:.038,projection:54,
};
// 10 · Vom Scheitel zum ersten freien Meter. Die Modellzeit bleibt von den Schnitten unabhängig.
globalThis.RiseSettings={
  tanks:1,startTemp:63.2,burnSeconds:4,rate:3,endHeight:7.7,endDrift:22,maxFrame:.085,
  cut:.96,opening:.845,grain:.077,maxPixels:2880,
  light:{attack:.038,release:.24,heat:.84,yaw:-.39,heading:.009,
    pitch:-.092,lower:.0035,shadow:1.93,angle:.058,flatten:.122,frequency:39,flicker:.054},
  eye:{start:[-.52,4.83,-.25],finish:[1.01,9.3,.76],focal:1030,
    roll:-.23,twist:.157,turn:-.10,lateral:.191,tilt:.072,pitch:-.116,
    crown:31,cables:10,lines:480,wrinkle:.13},
  sound:{level:.35,fire:.24,burnHz:178,seat:.07,tail:.11},
};

// 12 · Die gleiche Ventilzeit bei jedem Druck, auch auf dem Startfeld.
// Zeit in Sekunden, Strecke in Metern. Die Spieluhr läuft in Echtzeit.
globalThis.PassSettings={
  temp:64.4,tanks:1,heat:1.10,vent:.45,rate:1,maxFrame:.14,cut:2.05,maxPixels:3000,
  graph:{future:50,step:.25,refresh:.18,grid:10,minHeight:4,margin:1.13,
    recordStep:.1,maxSamples:2400,cancelMargin:28,keyStep:1,point:4.2,stroke:1.65,ink:'#1a2037',heat:'#aa3215'},
  lens:{minSpan:43,minHeight:58,floor:.711,seat:.67,portraitSeat:.59,portraitFloor:.63,portraitHorizon:.48,skyMargin:.08,horizon:.552,lag:.34,
    climb:.113,foreground:1.41,farDepth:420,slopeDepth:86,peakX:.20,peakUV:.337,
    minWidth:.83,maxWidth:1.87,farCover:1.19,fieldMarks:1780,saltContrast:.22,grain:.64},
  silk:{red:'#d33517',dark:'#8c1813',lit:'#ff6a30',folds:24,band:.39,width:2.58,
    flutter:3.25,mast:3.6,first:18,spacing:115,anchor:-.91,relative:2.9,plane:.85,basket:.76},
  dial:{offset:3.5,minGap:24,ink:'#16203a'},
  audio:{ventHz:1450,hiss:.062,impact:.27,felt:.23},
  music:{gain:.18,fadeIn:1.4,muteFade:.04},
  portrait:{zoom:.72,x:-90,y:92},
};
