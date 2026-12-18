// Spiellogik ohne DOM (läuft in Node: test/sim.test.js). Physik kommt unverändert aus src/physics.
// Phasen: 'scout' (erkunden) → 'fly' → 'done'.
(function (HB) {
  'use strict';
  const PH = HB.physics, T = HB.abq.tuning;
  const DT = 1 / 60;             // Physik-Schritt in Spielzeit
  const ENVELOPE_TOP = 24; // m über Korbboden (echte Größe, für Kollisionen)
  const BAND = 25, BANDS = 14;  // Windleiter: 14 Bänder à 25 m (0–350 m)

  // Wind kommt aus dem Wind-Modul (game/wind.js, später das echte aus der Handoff-Datei)
  function windAt(g, x, h) { return g.wind.wind(x, h, g.simT).u; }

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  const COLORS = [
    ['#e94f37', '#f6c445'], ['#2e86ab', '#f4f1de'], ['#6a4c93', '#ffca3a'], ['#1b998b', '#f46036'],
    ['#ff595e', '#1982c4'], ['#8ac926', '#2b2d42'], ['#f7b801', '#7678ed'], ['#d62246', '#fdfffc'],
  ];

  function makeTraffic(L, r) {
    const list = [];
    for (let i = 0; i < T.print.traffic; i++) {
      const front = false; // nichts verdeckt den eigenen Ballon
      const high = r() < 0.5;
      const alt = high ? 175 + r() * 120 : 25 + r() * 75;
      list.push({
        x: L.world.x0 + r() * (L.world.x1 - L.world.x0), alt, targetAlt: alt, vy: 0,
        z: front ? 1.25 : 0.35 + r() * 0.25, colors: COLORS[(i * 3) % COLORS.length],
        pattern: i % 4, timer: 30 + r() * 90, burn: 0,
      });
    }
    return list;
  }

  function create(L, seed) {
    const st = HB.state.createState({
      params: { groundTemp: L.groundTemp, windLayers: [{ from: -1e9, to: null, speed: 0 }], volume: L.volume,
        emptyMass: L.emptyMass + L.sandbags * L.sandbagKg, passengers: L.passengers },
    });
    PH.balloon.computeDerived(st, 0);
    st.balloon.innerTemp = st.derived.equilibriumTemp - 3; // aufgerüstet, kurz vor dem Abheben
    PH.balloon.computeDerived(st, 0);
    const r = rng(seed || 7);
    return {
      L, st, r, wind: HB.abq.createWindField(L.windProfile), phase: 'scout', phaseT: 0, simT: 0, pulse: 0,
      remainder: 0, dose: null, aid: {enabled:true, cue:null, next:0, aim:null},
      ctl: { burner: false, vent: false },
      sandbags: L.sandbags, marker: null, key: false, tookOff: false, groundT: 0,
      pibals: [], plan: [], known: {}, track: [], drops: [], smoke: [], fx: [], events: [], // known: Windleiter (Band à 25 m → Wind), vom Pilotballon erkundet
      traffic: makeTraffic(L, r),
      birds: { x: 300, alt: 70, vx: -3, n: 9, scatter: 0 },
      plane: { x: L.world.x1 + 600, alt: L.plane.alt, dir: -1, wait: 25 },
      result: null, trackT: 0, smokeT: 0,
    };
  }

  // ---------- Aktionen ----------
  function releasePibal(g) {
    if (g.phase !== 'scout' || g.pibals.length >= T.launch.pilotLimit) return false;
    g.pibals.push({ x: 0, alt: 3, trail: [{ x: 0, alt: 3 }], t: 0 });
    g.events.push({ type: 'pibal' });
    return true;
  }
  function setPlan(g, pts) { if (g.phase === 'scout') g.plan = pts.map(p => ({ x: p.x, alt: Math.max(0, p.alt) })); }
  function launch(g) {
    if (g.phase !== 'scout') return;
    if (!g.pibals.length) releasePibal(g);
    // Ein Startdruck zündet einen dosierten Stoß. Die Flamme heizt regulär, bis er verbraucht ist.
    g.pulse = T.launch.pulseSim;
    g.phase = 'fly'; g.phaseT = 0;
    g.events.push({ type: 'launch' });
  }
  function dropSandbag(g) {
    const b = g.st.balloon;
    if (g.phase !== 'fly' || g.sandbags <= 0) return false;
    g.sandbags--;
    g.st.params.emptyMass -= g.L.sandbagKg;
    PH.balloon.computeDerived(g.st,0);
    g.drops.push({ x: b.x, alt: b.altitude, vx: b.vx, vy: b.vy, spin: 0 });
    g.events.push({ type: 'sandbag' });
    return true;
  }
  function dropMarker(g) {
    const b = g.st.balloon;
    if (g.phase !== 'fly' || g.marker || b.onGround) return false;
    g.marker = { x: b.x, alt: b.altitude, vx: b.vx, vy: b.vy, landed: false, dist: null };
    g.events.push({ type: 'marker' });
    return true;
  }

  // Zielhilfe zeigt mögliche Eingaben. Sie gibt nie selbst Gas, öffnet kein Ventil
  // und versetzt weder den Ballon noch einen Preis.
  const A = T.lesson;
  function fall(m, wind, dt) {
    m.vy += (-7-m.vy)*Math.min(1,dt/0.8);
    m.vx += (wind-m.vx)*Math.min(1,dt/1.5);
    m.alt += m.vy*dt; m.x += m.vx*dt;
  }
  function impact(g) {
    const b=g.st.balloon, m={x:b.x,alt:b.altitude,vx:b.vx,vy:b.vy};
    for (let t=0; m.alt>0 && t<A.markerLimitSim; t+=A.previewStep) {
      fall(m,g.wind.wind(m.x,m.alt,g.simT+t).u,A.previewStep);
    }
    return m.x;
  }
  function fork(st) {
    return {...st, params:{...st.params,windLayers:[{...st.params.windLayers[0]}]},
      controls:{...st.controls}, balloon:{...st.balloon}, events:[]};
  }
  // Wo passieren wir den Pfahl, wenn wir jetzt kurz lüften und später abfangen?
  // Diese gröbere Rechnung steuert nur den Hinweis am Knopf.
  function pass(g) {
    const st=fork(g.st), b=st.balloon;
    let brake=null;
    for(let t=0;t<A.lookSim;t+=A.previewStep) {
      if(b.altitude<A.brakeHeight && b.vy<0 && brake===null) brake=t;
      st.controls.vent=t<A.ventSim;
      st.controls.burner=brake!==null && t-brake<A.brakeSim;
      st.params.windLayers[0].speed=g.wind.wind(b.x,b.altitude,g.simT+t).u;
      PH.balloon.step(st,A.previewStep,0);
      if (b.altitude<=g.L.pole.h && b.vy<0) return b.x;
    }
    return null;
  }

  function guidance(g) {
    const b=g.st.balloon, L=g.L, a=g.aid;
    a.cue=null;
    if(g.phase!=='fly'||b.onGround||g.pulse>0||g.dose||g.key)return;
    const lead=A.lead*L.timeScale;
    if(!g.marker) {
      a.aim=impact(g);
      const error=a.aim-L.target.x;
      if(Math.abs(error)<=L.target.r && (Math.abs(error)<=Math.abs(b.vx)*lead || error*b.vx>=0))
        a.cue='marker';
    } else if(!a.enabled) return;
    else if(!a.climbed && b.vx<0 && b.x<=A.climbAt && b.altitude<A.climbCeiling) {
      a.cue='burn';
    } else if(!a.vented && b.vx>0 && b.altitude>A.cueHeight) {
      if(g.simT>=a.next) { a.next=g.simT+A.refreshSim; a.pass=pass(g); }
      if(a.pass!==null && a.pass>=L.pole.x-b.vx*lead && a.pass<L.pole.x+L.pole.rx) a.cue='vent';
    } else if(!a.braked && a.vented && b.vy<0 && b.altitude<=A.brakeHeight-b.vy*lead) {
      a.cue='burn';
    }
  }

  // Am aufleuchtenden Knopf löst der Pilot einen dosierten Stoß aus.
  // Jeder neue Druck beendet die Dosierung. Im freien Flug gilt nur die Haltedauer.
  function press(g, action) {
    if(g.phase!=='fly')return false;
    const a=g.aid;
    g.pulse=0; g.dose=null;
    if(!a.enabled || a.cue!==action) return false;
    if(action==='vent') {
      a.vented=true; g.dose={kind:'vent',left:A.ventSim};
    } else if(action==='burn') {
      if(a.vented) { a.braked=true; g.dose={kind:'brake',left:A.brakeSim}; }
      else { a.climbed=true; g.dose={kind:'climb',left:A.climbLimitSim}; }
    }
    a.cue=null;
    return !!g.dose;
  }
  function valves(st,dose,dt) {
    if(dose.kind==='climb' && st.derived.netKg>=A.climbNet) return null;
    st.controls.burner=dose.kind!=='vent';
    st.controls.vent=dose.kind==='vent';
    dose.left-=dt;
    return dose.left>1e-8?dose:null;
  }

  // Die gestrichelte Spur bedeutet „jetzt loslassen“. Auch der Rest des
  // Startstoßes läuft durch denselben Integrator wie der wirkliche Korb.
  function forecast(g) {
    const st = fork(g.st);
    let dose = g.dose && {...g.dose};
    const b = st.balloon, points = [{ x:b.x, alt:b.altitude }];
    const steps = Math.round(g.L.timeScale*T.preview.seconds/DT);
    const stride = Math.max(1, Math.floor(steps/T.preview.samples));
    for (let i=0; i<steps; i++) {
      st.params.windLayers[0].speed = g.wind.wind(b.x,b.altitude,g.simT+(i+1)*DT).u;
      st.controls.burner = i*DT < g.pulse-1e-8;
      st.controls.vent = false;
      if(dose) dose=valves(st,dose,DT);
      PH.balloon.step(st,DT,0);
      if ((i+1)%stride === 0 || i === steps-1 || st.events.some(e=>e.type==='touchdown')) {
        points.push({x:b.x,alt:b.altitude});
        if (b.onGround && g.tookOff) break;
      }
    }
    return points;
  }

  // ---------- Welt (läuft in allen Phasen) ----------
  function stepWorld(g, dt) {
    const L = g.L;
    for (const p of g.pibals) {
      if (p.alt > 900) continue;
      p.t += dt; p.alt += T.launch.pilotRise * dt; p.x += windAt(g, p.x, p.alt) * dt;
      const band = Math.floor(p.alt / BAND);
      if (band < BANDS && g.known[band] == null) { g.known[band] = windAt(g, p.x, (band + 0.5) * BAND); g.events.push({ type: 'learned', band }); }
      if (p.t > T.launch.trailSim) { p.t = 0; p.trail.push({ x: p.x, alt: p.alt }); }
    }
    for (const t of g.traffic) {
      t.timer -= dt;
      if (t.timer < 0) {
        t.timer = 40 + g.r() * 100;
        t.targetAlt = t.alt > 140 ? 25 + g.r() * 70 : 180 + g.r() * 110; // fliegen selbst die Box
      }
      const want = Math.max(-1.2, Math.min(1.2, (t.targetAlt - t.alt) * 0.05));
      t.vy += (want - t.vy) * Math.min(1, dt * 0.1);
      t.burn = t.vy < want - 0.2 ? 1 : Math.max(0, t.burn - dt);
      t.alt += t.vy * dt; t.x += windAt(g, t.x, t.alt) * dt;
      const span = L.world.x1 - L.world.x0 + 400;
      if (t.x < L.world.x0 - 200) t.x += span;
      if (t.x > L.world.x1 + 200) t.x -= span;
    }
    const bd = g.birds;
    bd.x += bd.vx * dt; bd.scatter = Math.max(0, bd.scatter - dt * 0.05);
    if (bd.x < L.world.x0 - 100) { bd.x = L.world.x1 + 100; bd.alt = 40 + g.r() * 120; }
    const pl = g.plane;
    if (pl.wait > 0) { pl.wait -= dt; if (pl.wait <= 0) { pl.dir = -pl.dir; pl.x = pl.dir > 0 ? L.world.x0 - 300 : L.world.x1 + 300; pl.alt = L.plane.alt + (g.r() - 0.5) * 40; } }
    else {
      pl.x += pl.dir * 9 * dt;
      if (pl.x < L.world.x0 - 320 || pl.x > L.world.x1 + 320) pl.wait = L.plane.every * (0.7 + g.r() * 0.6);
    }
    g.smokeT += dt;
    if (g.smokeT > 1.6) {
      g.smokeT = 0;
      for (const cx of L.chimneys) g.smoke.push({ x: cx + 3, alt: 9, age: 0 });
    }
    for (const s of g.smoke) { s.age += dt; s.alt += 1.0 * dt; s.x += windAt(g, s.x, s.alt) * dt; }
    g.smoke = g.smoke.filter(s => s.age < 45);
    for (const d of g.drops) {
      if (d.landed) continue;
      d.vy = Math.max(-25, d.vy - 9.81 * dt); d.vx *= (1 - dt * 0.2);
      d.alt += d.vy * dt; d.x += d.vx * dt; d.spin += dt * 4;
      if (d.alt <= 0) { d.alt = 0; d.landed = true; g.events.push({ type: 'thud', x: d.x }); }
    }
    const m = g.marker;
    if (m && !m.landed) {
      fall(m,windAt(g,m.x,m.alt),dt);
      if (m.alt <= 0) {
        m.alt = 0; m.landed = true; m.dist = Math.abs(m.x - L.target.x);
        g.events.push({ type: 'markerLanded', dist: m.dist, hit: m.dist <= L.target.r });
      }
    }
  }

  // ---------- Ballon ----------
  function finish(g, reason) {
    if (g.phase === 'done') return;
    const L = g.L, b = g.st.balloon;
    const inField = b.x >= L.field.x0 && b.x <= L.field.x1;
    g.phase = 'done'; g.phaseT = 0;
    g.result = {
      reason,
      marker: g.marker && g.marker.landed ? g.marker.dist : null,
      markerHit: !!(g.marker && g.marker.landed && g.marker.dist <= L.target.r),
      key: g.key,
      home: reason === 'landed' && inField,
      soft: reason === 'landed' && (g.lastTouch || 0) < T.route.soft,
      sandbagsLeft: g.sandbags,
      x: b.x, time: g.simT,
    };
    g.result.stars = (g.result.markerHit ? 1 : 0) + (g.key ? 1 : 0) + (g.result.home ? 1 : 0);
    g.events.push({ type: 'finish', reason });
  }

  function stepBalloon(g, dt) {
    const L = g.L, st = g.st, b = st.balloon;
    if (g.ctl.vent) g.pulse = 0;
    st.controls.burner = g.ctl.burner || g.pulse > 1e-8;
    st.controls.vent = g.ctl.vent;
    g.pulse = Math.max(0, g.pulse - dt);
    if(g.dose) g.dose=valves(st,g.dose,dt);
    // Physik bleibt unverändert: sie bekommt den Wind am Ballonort als eine einzige Schicht
    st.params.windLayers[0].speed = windAt(g, b.x, b.altitude);
    const wind = st.params.windLayers[0].speed;
    if (Math.abs(wind) > T.cues.calm) {
      const direction = Math.sign(wind);
      if (g.lastWind && direction !== g.lastWind) g.events.push({ type:'shift', direction });
      g.lastWind = direction;
    }
    PH.balloon.step(st, dt, 0);
    for (const e of st.events) {
      if (e.type === 'liftoff') { g.tookOff = true; g.events.push({ type: 'liftoff' }); }
      if (e.type === 'touchdown' && g.tookOff) {
        g.lastTouch = e.speed;
        g.events.push({ type: 'touchdown', speed: e.speed });
        if (b.x > L.river.x0 && b.x < L.river.x1) return finish(g, 'river');
      }
    }
    st.events.length = 0;

    if (g.tookOff && b.onGround && !g.ctl.burner) { g.groundT += dt; if (g.groundT > T.route.settleSim) return finish(g, 'landed'); }
    else g.groundT = 0;

    for (const w of L.lines) {
      if (b.x > w.x0 - 6 && b.x < w.x1 + 6 && w.h > b.altitude - 0.5 && w.h < b.altitude + ENVELOPE_TOP) return finish(g, 'strom');
    }
    const pl = g.plane;
    if (pl.wait <= 0 && Math.abs(pl.x - b.x) < 16 && Math.abs(pl.alt - (b.altitude + 14)) < 16) return finish(g, 'flugzeug');
    if (b.x > L.world.x1) return finish(g, 'berge');
    if (b.x < L.world.x0) return finish(g, 'weg');

    const delta=Math.hypot((b.x-L.pole.x)/L.pole.rx,(b.altitude-L.pole.h)/L.pole.ry);
    g.closest = Math.min(g.closest ?? Infinity,delta);
    if(!g.key && delta<=1) {
      g.key = true; g.events.push({ type: 'key' });
    }
    const bd = g.birds;
    if (Math.abs(bd.x - b.x) < 30 && Math.abs(bd.alt - (b.altitude + 12)) < 25 && bd.scatter < 0.5) {
      bd.scatter = 1; g.events.push({ type: 'birds' });
    }
  }

  /** Ein Bildschirm-Frame. dtReal in echten Sekunden. */
  function frame(g, dtReal) {
    dtReal = Math.min(dtReal, T.maxFrame);
    g.phaseT += dtReal;
    const L = g.L;
    const scouting = g.phase === 'scout';
    if (scouting && !g.pibals.length && g.phaseT >= T.launch.pilotDelay) releasePibal(g);
    const simDt = dtReal * L.timeScale * (scouting ? T.launch.scoutSpeed : 1);
    // Der Druckregler schaltet nur auf ganzen 1/60-s-Schritten, auch auf 120-Hz-Displays.
    g.remainder += simDt;
    const n = Math.floor((g.remainder+1e-9)/DT);
    const h = DT;
    g.remainder -= n*DT;
    for (let i = 0; i < n; i++) {
      stepWorld(g, h);
      if (g.phase === 'fly') {
        g.simT += h;
        stepBalloon(g, h);
        g.trackT += h;
        if (g.trackT > 1) { g.trackT = 0; g.track.push({ x: g.st.balloon.x, alt: g.st.balloon.altitude }); }
      }
    }
    guidance(g);
  }

  HB.abq.sim = { create, press, impact, frame, forecast, releasePibal, setPlan, launch, dropSandbag, dropMarker, windAt, DT, ENVELOPE_TOP, BAND, BANDS };
})(globalThis.HB = globalThis.HB || {});
