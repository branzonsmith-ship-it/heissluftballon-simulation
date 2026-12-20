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

  function create(L) {
    const st = HB.state.createState({
      params: { groundTemp: L.groundTemp, windLayers: [{ from: -1e9, to: null, speed: 0 }], volume: L.volume,
        emptyMass: L.emptyMass + L.sandbags * L.sandbagKg, passengers: L.passengers },
    });
    PH.balloon.computeDerived(st, 0);
    st.balloon.innerTemp = st.derived.equilibriumTemp - T.start.preheatGap; // aufgerüstet, kurz vor dem Abheben
    PH.balloon.computeDerived(st, 0);
    return {
      L, st, wind: HB.abq.createWindField(L.windProfile), phase: 'scout', phaseT: 0, simT: 0,
      ctl: { burner: false, vent: false },
      preparedTemp: st.balloon.innerTemp, capacity: L.sandbags, sandbags: L.sandbags, marker: null, attempts: 0, returning: false, tookOff: false, groundT: 0,
      pibals: [], known: {}, measurements:0, observations: [], track: [], drops: [], events: [], // known: Windleiter (Band à 25 m → Wind), vom Pilotballon erkundet
      plane: L.crossing ? { ...L.crossing, x:L.crossing.time*L.timeScale*L.crossing.speed } : null,
      swing: {angle:0,velocity:0},
      result: null, tension: 0, trackT: 0, distance: 0,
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
    if (!g.L.low && (!g.L.lesson || g.L.lesson==='wind') && !g.pibals.length) releasePibal(g);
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
  function hit(g) {
    return !!(g.L.target && g.marker?.landed && g.marker.dist<=g.L.target.r);
  }
  function needsMarker(g) {
    return !!(g.L.target && !g.L.free && !g.L.lesson && (!g.marker || (g.marker.landed && !hit(g))));
  }
  function dropMarker(g) {
    const b = g.st.balloon;
    if (!needsMarker(g) || g.phase !== 'fly' || b.onGround) return false;
    g.attempts++;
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
        if(p.band<(g.L.probeBands??BANDS)) {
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

  // Eine angekündigte Querung auf Morgen II. Die Uhr läuft erst ab dem Start.
  // Wir messen den Abstand zur ganzen Hülle. Keine unsichtbare Trefferbox.
  function traffic(g) {
    const p=g.plane;
    if(!p)return;
    const b=g.st.balloon;
    p.x=(p.time*g.L.timeScale-g.simT)*p.speed;
    const dx=p.x-b.x;
    p.warning=dx>0 && dx<Math.max(0,p.speed+b.vx)*g.L.timeScale*p.lead;
    if(dx<=0 && p.gap==null) {
      p.gap=Math.max(0,b.altitude-p.alt,p.alt-b.altitude-ENVELOPE_TOP);
      g.events.push({type:'pass',gap:p.gap});
    }
  }

  function advanceMarker(m, g, t, dt) {
    const M = g.L.marker;
    m.vy += (-M.terminal - m.vy) * Math.min(1, dt / M.air);
    m.vx += (g.wind.wind(m.x, m.alt, t).u - m.vx) * Math.min(1, dt / M.drift);
    // Bodenberührung innerhalb des letzten Zeitschritts, auch in der Vorschau.
    const flight = m.vy<0 ? Math.min(dt,m.alt/-m.vy) : dt;
    m.x += m.vx * flight;
    m.alt = flight<dt ? 0 : Math.max(0,m.alt + m.vy * dt);
  }
  // Ein zweiter, rein rechnerischer Wurf. Das Fadenkreuz folgt dem Wind, keine Zielkorrektur.
  function impact(g) {
    const b = g.st.balloon, stride=Math.max(1,Math.round(g.L.marker.predictionStep/DT));
    const m = { x: b.x, alt: b.altitude, vx: b.vx, vy: b.vy };
    const track=[{...m}];
    for (let i=0; m.alt>0; i++) {
      advanceMarker(m,g,g.simT+i*DT,DT);
      if(!m.alt || (i+1)%stride===0)track.push({x:m.x,alt:m.alt});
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
    g.impactVX=b.vx;
    g.phase = 'done'; g.phaseT = 0;
    g.result = {
      reason,
      marker: g.marker && g.marker.landed ? g.marker.dist : null,
      markerHit: hit(g), attempts:g.attempts,
      home: reason === 'landed' && inField,
      soft: reason === 'landed' && (g.lastTouch || 0) < L.soft,
      sandbagsLeft: g.sandbags,
      x: b.x, time: g.simT,
    };
    g.result.speed = g.lastTouch ?? null;
    g.result.stars = (g.result.markerHit ? 1 : 0) + (g.result.home ? 1 : 0);
    const r = g.result, scores = E.score;
    r.success=!L.free && !L.lesson && r.home && (!L.target || r.markerHit)
      && (!L.low?.limit || b.maxAltitude<=L.low.limit);
    if(L.crest) {
      r.success=g.summitAt!=null;
      r.home=false;r.stars=Number(r.markerHit)+Number(r.success);
    }
    if(L.low?.duration){
      r.air=g.airtime??0;
      r.pulses=g.low.burns.length+1;
      r.home=false;
      r.success=reason==='time' && r.air>=L.low.duration && r.pulses<=L.low.count && b.maxAltitude<L.low.limit;
      r.stars=Number(r.success);
    }
    const aim = r.markerHit ? scores.marker * (1 - r.marker / L.target.r) : 0;
    const center = r.home ? scores.landing * (1 - Math.abs(2*b.x-L.field.x0-L.field.x1) / (L.field.x1-L.field.x0)) : 0;
    r.points = Math.round(r.stars * scores.objective + aim + center
      + (r.home && r.soft ? scores.soft : 0) + (r.success ? r.sandbagsLeft * scores.bag : 0));
    g.ctl.burner = g.ctl.vent = false;
    g.events.push({ type: 'finish', reason });
  }

  function terrain(L,x) {
    if(L.hills) {
      let floor=0;
      for(const q of L.hills){
        const u=Math.abs(x-q.x)/q.r;
        if(u>=1)continue;
        if(q.contour){
          const line=q.contour,[left,base]=line[0],right=line.at(-1)[0];
          const v=left+(right-left)*(.5+(x-q.x)/(2*q.r));
          let i=1;
          while(i<line.length-1 && line[i][0]<v)i++;
          const [x0,y0]=line[i-1],[x1,y1]=line[i];
          return q.h*(base-y0-(v-x0)*(y1-y0)/(x1-x0))/(base-q.crest);
        }
        if(q.profile || q.kind==='oak'){
          const a=q.profile||T.canopy,v=(a.length-1)*(.5+(x-q.x)/(2*q.r)),i=Math.min(a.length-2,Math.floor(v));
          return q.h*(a[i]+(a[i+1]-a[i])*(v-i))*.01;
        }
        const wave=.042*Math.sin(x*.116)+.028*Math.cos(x*.256)+.013*Math.sin(x*1.231);
        const shape=q.kind==='fir'?1-u*u:Math.pow(1-u,1.08);
        floor=Math.max(floor,q.h*shape*(1+wave*Math.min(1,u*7)));
      }
      return floor;
    }
    const bank=L.low?.bank;
    if(!bank || Math.abs(x-bank.x)>=bank.r)return 0;
    const d=Math.abs(x-bank.x)/bank.r;
    return bank.h*(1-d*d*(3-2*d));
  }
  function stepBalloon(g, dt) {
    const L = g.L, st = g.st, b = st.balloon;
    st.controls.burner = g.ctl.burner; st.controls.vent = g.ctl.vent;
    // Physik bleibt unverändert: sie bekommt den Wind am Ballonort als eine einzige Schicht
    st.params.windLayers[0].speed = windAt(g, b.x, b.altitude);
    const oldX=b.x;
    // Die Bodenhöhe am Ende dieses kurzen Schritts. Keine neue Flugphysik.
    const floor=L.low?.bank || L.hills?terrain(L,b.x+b.vx*dt):0;
    PH.balloon.step(st, dt, floor);
    g.distance+=Math.abs(b.x-oldX);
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
      if (e.type === 'liftoff') {
        g.tookOff = true;
        if(L.low?.duration)g.airStart=g.simT;
        g.events.push({ type: 'liftoff' });
      }
      if (e.type === 'touchdown' && g.tookOff) {
        if(L.low?.duration)g.airtime=g.simT-g.airStart;
        g.lastTouch = e.speed;
        g.events.push({ type: 'touchdown', speed: e.speed });
        if(L.hills && floor>0)return finish(g,'ridge');
        if (L.river && !L.free && !L.lesson && b.x > L.river.x0 && b.x < L.river.x1) return finish(g, 'river');
        if (!L.lesson && e.speed>=L.impact)return finish(g,'impact');
        if (L.low)return finish(g,floor>0?'bank':'landed');
      }
    }
    st.events.length = 0;
    if(L.crest && g.tookOff && g.summitAt==null && b.x>=L.crest){
      if(!hit(g))return finish(g,'missed');
      if(b.altitude>=L.cloudBase){
      g.summitAt=g.simT;
      g.events.push({type:'summit'});
      }
    }
    if(L.low?.duration && g.tookOff) {
      g.airtime=g.simT-g.airStart;
      if(b.altitude>=L.low.limit)return finish(g,'ceiling');
      if(g.airtime>=L.low.duration-1e-8){
        g.airtime=L.low.duration;
        return finish(g,'time');
      }
    }

    if (g.tookOff && b.onGround && !g.ctl.burner) { g.groundT += dt; if (g.groundT > L.settle) return finish(g, 'landed'); }
    else g.groundT = 0;

    if ((L.free && !L.world) || g.summitAt!=null || (L.crest && hit(g) && b.x>=L.crest))return;
    if (L.free || L.lesson || L.leg || L.low) {
      if (b.x>L.world.x1 || b.x<L.world.x0)finish(g,'weg');
      return;
    }
    for (const w of L.lines) {
      if (b.x > w.x0 - D.cableMargin && b.x < w.x1 + D.cableMargin && w.h > b.altitude - 0.5 && w.h < b.altitude + ENVELOPE_TOP) return finish(g, 'strom');
    }
    traffic(g);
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
    const air = !p ? 0 : 1 - Math.hypot((p.x - b.x) / E.near, (p.alt - b.altitude - ENVELOPE_TOP/2) / E.air);
    const ridge=L.hills?1-(b.altitude-terrain(L,b.x+b.vx*7))/25:0;
    const value = Math.max(0, ground, wire, air, ridge);
    if (value > 0 && !g.tension) g.events.push({ type: 'danger' });
    g.tension = value;
  }

  // Integral der linearen Zeitrampe. Das gesamte Modell teilt eine Uhr.
  // Keine Änderung von Brennerleistung, Kräften oder den Höhenstufen.
  function flightTime(t) {
    const ramp=T.start.ramp, factor=T.start.initialRate;
    const u=Math.min(t,ramp);
    return t-(1-factor)*u*(1-u/(2*ramp));
  }

  /** Ein Bildschirm-Frame. dtReal in echten Sekunden. */
  function frame(g, dtReal) {
    dtReal = Math.min(dtReal, T.clock.maxFrame);
    g.phaseT += dtReal;
    const L = g.L;
    if (!L.lesson && !L.low && g.phase === 'scout' && !g.pibals.length && g.phaseT >= T.start.probeDelay) releasePibal(g);
    const simDt = dtReal * L.timeScale;
    if (g.phase === 'done') return;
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

  HB.abq.sim = { terrain, flightTime, hit, needsMarker, impact, forecast, recovery, create, frame, setLoad, releasePibal, launch, dropSandbag, dropMarker, windAt, reversal, DT, ENVELOPE_TOP, BAND, BANDS };
})(globalThis.HB = globalThis.HB || {});
