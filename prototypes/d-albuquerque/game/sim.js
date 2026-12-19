// Spiellogik ohne DOM (läuft in Node: test/sim.test.js). Physik kommt unverändert aus src/physics.
// Phasen: 'scout' (Wind erkunden) → 'fly' → 'done'.
(function (HB) {
  'use strict';
  const PH = HB.physics, T = HB.abq.tune;
  const DT = T.clock.step;             // Physik-Schritt in Spielzeit
  const D = T.world, E = T.feedback;
  const ENVELOPE_TOP = D.envelope;
  const BAND = T.wind.band, BANDS = T.wind.bands;

  // Wind kommt aus dem Wind-Modul (game/wind.js, später das echte aus der Handoff-Datei)
  function windAt(g, x, h) { return g.wind.wind(x, h, g.simT).u; }

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  function create(L, seed) {
    const st = HB.state.createState({
      params: { groundTemp: L.groundTemp, windLayers: [{ from: -1e9, to: null, speed: 0 }], volume: L.volume,
        emptyMass: L.emptyMass + L.sandbags * L.sandbagKg, passengers: L.passengers },
    });
    PH.balloon.computeDerived(st, 0);
    st.balloon.innerTemp = st.derived.equilibriumTemp - T.start.preheatGap; // aufgerüstet, kurz vor dem Abheben
    PH.balloon.computeDerived(st, 0);
    const r = rng(seed || 7);
    return {
      L, st, r, wind: HB.abq.createWindField(L.windProfile), phase: 'scout', phaseT: 0, simT: 0,
      ctl: { burner: false, vent: false },
      preparedTemp: st.balloon.innerTemp, capacity: L.sandbags, sandbags: L.sandbags, marker: null, returning: false, tookOff: false, groundT: 0,
      pibals: [], known: {}, measurements:0, observations: [], track: [], drops: [], events: [], // known: Windleiter (Band à 25 m → Wind), vom Pilotballon erkundet
      plane: { x: L.world.x1 + 600, alt: L.plane.alt, dir: -1, wait: D.aircraftWait },
      swing: {angle:0,velocity:0},
      result: null, tension: 0, trackT: 0,
    };
  }

  // ---------- Aktionen ----------
  // Ein leichterer Korb braucht weniger Vorwärme. Auch mit einem Sack bleibt der
  // Ballon beim Aufrüsten knapp unter seiner neuen Gleichgewichtstemperatur.
  function setLoad(g,n) {
    if(g.phase!=='scout' || g.L.lesson || !Number.isInteger(n) || n<1 || n>g.capacity)return false;
    g.sandbags=n;
    g.L={...g.L,sandbags:n};
    const st=g.st;
    st.params.emptyMass=g.L.emptyMass+n*g.L.sandbagKg;
    PH.balloon.computeDerived(st,0);
    st.balloon.innerTemp=Math.min(g.preparedTemp,st.derived.equilibriumTemp-T.survey.minGap);
    PH.balloon.computeDerived(st,0);
    return true;
  }
  function releasePibal(g) {
    if (g.phase !== 'scout' || g.pibals.length >= T.start.probes) return false;
    g.pibals.push({id:g.pibals.length+1, band:Math.floor(D.pilotBase/BAND), age:0, t0:0, x0:0, z0:D.pilotBase,
      x: 0, alt: D.pilotBase, trail: [{ x: 0, alt: D.pilotBase }], t: 0 });
    g.events.push({ type: 'pibal' });
    return true;
  }
  function launch(g) {
    if (g.phase !== 'scout') return;
    if ((!g.L.lesson || g.L.lesson==='wind') && !g.pibals.length) releasePibal(g);
    g.phase = 'fly'; g.phaseT = 0;
    g.events.push({ type: 'launch' });
  }
  function dropSandbag(g) {
    const b = g.st.balloon;
    if (g.phase !== 'fly' || g.sandbags <= 0) return false;
    g.sandbags--;
    g.st.params.emptyMass -= g.L.sandbagKg;
    // Die Kraft springt, Ort und Geschwindigkeit bleiben stetig.
    PH.balloon.computeDerived(g.st, 0);
    g.drops.push({ x: b.x, alt: b.altitude, vx: b.vx, vy: b.vy, spin: 0, time: g.simT });
    g.events.push({ type: 'sandbag' });
    return true;
  }
  function dropMarker(g) {
    const b = g.st.balloon;
    if (!g.L.target || g.L.free || g.L.lesson || g.phase !== 'fly' || g.marker || b.onGround) return false;
    g.marker = { releaseX:b.x, x: b.x, alt: b.altitude, vx: b.vx, vy: b.vy, landed: false, dist: null };
    g.events.push({ type: 'marker' });
    return true;
  }

  // ---------- Welt (läuft in allen Phasen) ----------
  // Ein Pilotballon folgt der Luft. Der Aufstieg relativ zur Luft ist vorgegeben,
  // dazu kommt die örtliche Vertikalströmung. Erst ein vollständig durchflogener
  // Abschnitt liefert aus zwei Ortsbestimmungen einen Mittelwind (Δx/Δt).
  function sound(g,p,dt) {
    if(p.alt>=D.pilotTop || p.age>=T.start.probeLife || p.alt<=0)return;
    let left=dt;
    while(left>0) {
      const flow=g.wind.wind(p.x,p.alt,g.simT);
      const climb=T.start.probeSpeed+(flow.w||0);
      const top=(p.band+1)*BAND;
      const toTop=climb>0?(top-p.alt)/climb:Infinity;
      const crossed=toTop<=left;
      const h=crossed?toTop:left;
      const u=g.wind.wind(p.x+flow.u*h/2,p.alt+climb*h/2,g.simT).u;
      p.x+=u*h;
      p.alt=crossed?top:p.alt+climb*h;
      p.t+=h; p.age+=h;
      left-=h;
      if(crossed) {
        if(p.band<BANDS) {
          const dx=p.x-p.x0, elapsed=p.age-p.t0;
          const obs={from:p.z0,to:top,dx,dt:elapsed,u:dx/elapsed,probe:p.id};
          g.known[p.band]=obs.u;g.measurements++;
          g.observations[p.band]=g.latest=obs;
          g.events.push({type:'learned',band:p.band});
        }
        p.band++; p.z0=top; p.x0=p.x; p.t0=p.age;
      }
    }
    if(p.t>=T.start.trailStep) {
      p.t%=T.start.trailStep;
      p.trail.push({x:p.x,alt:p.alt});
    }
  }
  function stepWorld(g,dt) {
    for(const p of g.pibals)sound(g,p,dt);
  }
  // Eingrenzung durch die erste und letzte belastbare Messschicht.
  // Eine schwache Strömung allein sagt nichts über eine Umkehr aus.
  function reversal(g) {
    let last;
    for(const sample of g.observations) {
      if(!sample || Math.abs(sample.u)<T.wind.calm)continue;
      if(last && last.u*sample.u<0)return {below:last,above:sample};
      last=sample;
    }
    return null;
  }

  // Dekoration einmal pro Bild bewegen. Ballon und Abwürfe behalten ihre kleinen Zeitschritte.
  function scenery(g, dt) {
    const L = g.L;
    if(L.free || L.lesson || L.leg)return;
    const pl = g.plane;
    if (pl.wait > 0) { pl.wait -= dt; if (pl.wait <= 0) { pl.dir = -pl.dir; pl.x = pl.dir > 0 ? L.world.x0 - 300 : L.world.x1 + 300; pl.alt = L.plane.alt + (g.r() - 0.5) * D.aircraftSpread; } }
    else {
      pl.x += pl.dir * D.aircraftSpeed * dt;
      if (pl.x < L.world.x0 - 320 || pl.x > L.world.x1 + 320) pl.wait = L.plane.every * (1 + (2 * g.r() - 1) * D.aircraftJitter);
    }
  }

  function advanceMarker(m, g, t, dt) {
    const M = g.L.marker;
    m.vy += (-M.terminal - m.vy) * Math.min(1, dt / M.air);
    m.vx += (g.wind.wind(m.x, m.alt, t).u - m.vx) * Math.min(1, dt / M.drift);
    m.alt += m.vy * dt; m.x += m.vx * dt;
  }
  // Ein zweiter, rein rechnerischer Wurf. Das Fadenkreuz folgt dem Wind, keine Zielkorrektur.
  function impact(g) {
    const b = g.st.balloon, dt = g.L.marker.predictionStep;
    const m = { x: b.x, alt: b.altitude, vx: b.vx, vy: b.vy };
    const track=[{...m}];
    for (let t = g.simT; m.alt > 0; t += dt) {
      advanceMarker(m,g,t,dt);
      track.push({x:m.x,alt:Math.max(0,m.alt)});
    }
    return { track, x: m.x, hit: Math.abs(m.x - g.L.target.x) <= g.L.target.r };
  }
  function falling(g, dt) {
    const L = g.L;
    for (const d of g.drops) {
      if (d.landed) continue;
      d.vy = Math.max(-D.bagTerminal, d.vy - PH.constants.G * dt); d.vx *= (1 - dt * D.bagDrag);
      d.alt += d.vy * dt; d.x += d.vx * dt; d.spin += dt * D.bagSpin;
      if (d.alt <= 0) { d.alt = 0; d.landed = true; g.events.push({ type: 'thud', x: d.x }); }
    }
    const m = g.marker;
    if (m && !m.landed) {
      advanceMarker(m, g, g.simT, dt);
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
      home: reason === 'landed' && inField,
      soft: reason === 'landed' && (g.lastTouch || 0) < L.soft,
      sandbagsLeft: g.sandbags,
      x: b.x, time: g.simT,
    };
    g.result.speed = g.lastTouch ?? null;
    g.result.stars = (g.result.markerHit ? 1 : 0) + (g.result.home ? 1 : 0);
    const r = g.result, scores = E.score;
    r.success=!L.free && !L.lesson && r.home && (!L.target || r.markerHit);
    const aim = r.markerHit ? scores.marker * (1 - r.marker / L.target.r) : 0;
    const center = r.home ? scores.landing * (1 - Math.abs(2*b.x-L.field.x0-L.field.x1) / (L.field.x1-L.field.x0)) : 0;
    r.points = Math.round(r.stars * scores.objective + aim + center
      + (r.home && r.soft ? scores.soft : 0) + (r.success ? r.sandbagsLeft * scores.bag : 0));
    g.ctl.burner = g.ctl.vent = false;
    g.events.push({ type: 'finish', reason });
  }

  function stepBalloon(g, dt) {
    const L = g.L, st = g.st, b = st.balloon;
    st.controls.burner = g.ctl.burner; st.controls.vent = g.ctl.vent;
    // Physik bleibt unverändert: sie bekommt den Wind am Ballonort als eine einzige Schicht
    st.params.windLayers[0].speed = windAt(g, b.x, b.altitude);
    PH.balloon.step(st, dt, 0);
    if(b.altitude>=b.maxAltitude)g.lastDescent=b.x;
    // Gedämpftes Pendel der Aufhängung im beschleunigten Bezugssystem.
    // Es liest die Kräfte nur. Flugbahn und Fangpunkt bleiben die des gemeinsamen Moduls.
    const C=PH.constants, d=st.derived, pend=g.swing, rig=T.envelope3d;
    const inertia=d.mass+d.innerAirMass+C.ADDED_MASS*d.displacedAirMass;
    const ax=d.forces.netX/inertia;
    const restoring=(ax*Math.cos(pend.angle)-C.G*Math.sin(pend.angle))/rig.gravityArm;
    pend.velocity+=dt*(restoring-rig.damping*pend.velocity);
    pend.angle+=dt*pend.velocity;
    for (const e of st.events) {
      if (e.type === 'liftoff') { g.tookOff = true; g.events.push({ type: 'liftoff' }); }
      if (e.type === 'touchdown' && g.tookOff) {
        g.lastTouch = e.speed;
        g.events.push({ type: 'touchdown', speed: e.speed });
        if (L.river && !L.free && !L.lesson && b.x > L.river.x0 && b.x < L.river.x1) return finish(g, 'river');
      }
    }
    st.events.length = 0;

    if (g.tookOff && b.onGround && !g.ctl.burner) { g.groundT += dt; if (g.groundT > L.settle) return finish(g, 'landed'); }
    else g.groundT = 0;

    if (L.free || L.lesson || L.leg) {
      if (b.x>L.world.x1 || b.x<L.world.x0)finish(g,'weg');
      return;
    }
    for (const w of L.lines) {
      if (b.x > w.x0 - D.cableMargin && b.x < w.x1 + D.cableMargin && w.h > b.altitude - 0.5 && w.h < b.altitude + ENVELOPE_TOP) return finish(g, 'strom');
    }
    const pl = g.plane;
    if (pl.wait <= 0 && Math.abs(pl.x - b.x) < D.aircraftHit && Math.abs(pl.alt - (b.altitude + 14)) < D.aircraftHit) return finish(g, 'flugzeug');
    if (b.x > L.world.x1) return finish(g, 'berge');
    if (b.x < L.world.x0) return finish(g, 'weg');

    // Erst wenn sich der Korb selbst auf den Rückweg macht, die Umkehr protokollieren.
    if (!g.returning && b.x<0 && b.vx>L.returnSpeed) {
      g.turnX=b.x;
      g.returning=true; g.returnAt=g.simT; g.events.push({type:'turn'});
    }
  }

  function warning(g) {
    const b = g.st.balloon, L = g.L, p = g.plane;
    const ground = b.vy < -E.descent && (b.x > L.field.x1 || b.x < L.field.x0)
      ? 1 - b.altitude / E.danger : 0;
    const wire = L.lines.reduce((a, w) => Math.max(a, 1 - Math.max(
      (w.x0 - b.x) / E.near, (b.x - w.x1) / E.near, Math.abs(w.h - b.altitude) / E.wire)), 0);
    const air = p.wait > 0 ? 0 : 1 - Math.hypot((p.x - b.x) / E.near, (p.alt - b.altitude - 14) / E.air);
    const value = Math.max(0, ground, wire, air);
    if (value > 0 && !g.tension) g.events.push({ type: 'danger' });
    g.tension = value;
  }

  /** Ein Bildschirm-Frame. dtReal in echten Sekunden. */
  function frame(g, dtReal) {
    dtReal = Math.min(dtReal, T.clock.maxFrame);
    g.phaseT += dtReal;
    const L = g.L;
    if (!L.lesson && g.phase === 'scout' && !g.pibals.length && g.phaseT >= T.start.probeDelay) releasePibal(g);
    const simDt = dtReal * L.timeScale;
    if (g.phase === 'done') return;
    scenery(g, simDt);
    const n = Math.max(1, Math.round(simDt / DT));
    const h = simDt / n;
    for (let i = 0; i < n && g.phase !== 'done'; i++) {
      stepWorld(g, h);
      falling(g, h);
      if (g.phase === 'fly') {
        g.simT += h;
        stepBalloon(g, h);
        g.trackT += h;
        if (g.trackT > D.trackStep) { g.trackT = 0; g.track.push({ x: g.st.balloon.x, alt: g.st.balloon.altitude }); }
      }
    }
    if (g.phase === 'fly' && !L.free && !L.lesson) warning(g);
  }

  function copyForForecast(st,burner) {
    return { balloon: { ...st.balloon }, controls: { burner, vent: false },
      params: { ...st.params, windLayers: [{ ...st.params.windLayers[0] }] }, time: st.time, events: [] };
  }
  // Wie weit sinkt der Korb bei voller Flamme noch? Nur die vertikale Bewegung
  // ist gefragt. Sie ist im Flugmodell vom horizontalen Wind unabhängig. Kein
  // Zugriff auf höhere Windschichten, Sollhöhe oder spätere Eingaben.
  function recovery(g) {
    const now=g.st.balloon;
    if(g.phase!=='fly' || g.replay || now.onGround || now.vy>=-T.recovery.minSink)return null;
    const tmp=copyForForecast(g.st,true),b=tmp.balloon;
    let low=b.altitude;
    for(let i=0;i<T.recovery.seconds/DT;i++) {
      PH.balloon.step(tmp,DT,0);
      low=Math.min(b.altitude,low);
      if(b.onGround || b.vy>=0)return {height:low,loss:now.altitude-low,ground:b.onGround};
    }
    return null;
  }
  // Freie Flugbahn ab jetzt, wenn man beide Ventile schließt. Dieselbe Physik in einer
  // eigenen Kopie. Nur die zeitliche Auflösung der Vorschau ist gröber als im Flug.
  function forecast(g) {
    const F = T.forecast, tmp=copyForForecast(g.st,false);
    const b = tmp.balloon, points = [];
    const span = g.L.timeScale * F.seconds / F.points;
    const steps = Math.ceil(span / F.step), dt = span / steps;
    let t = g.simT;
    for (let i = 0; i < F.points; i++) {
      for (let n = 0; n < steps; n++) {
        tmp.params.windLayers[0].speed = g.wind.wind(b.x, b.altitude, t).u;
        PH.balloon.step(tmp, dt, 0); t += dt;
        if (tmp.events.at(-1)?.type === 'touchdown') break;
      }
      points.push({ x: b.x, alt: b.altitude });
      if (b.onGround) break;
    }
    return points;
  }

  HB.abq.sim = { impact, forecast, recovery, create, frame, setLoad, releasePibal, launch, dropSandbag, dropMarker, windAt, reversal, DT, ENVELOPE_TOP, BAND, BANDS };
})(globalThis.HB = globalThis.HB || {});
