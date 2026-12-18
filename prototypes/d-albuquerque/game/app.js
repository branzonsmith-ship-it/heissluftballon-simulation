// Verdrahtung: Eingaben, Spielschleife, Ereignisse → Klang, Effekte, Sätze, Ergebnis.
(function (HB) {
  'use strict';
  const T = HB.abq.tuning, S = HB.abq.sim, V = HB.abq.view, AU = HB.abq.audio, $ = (id) => document.getElementById(id);
  const F=T.feedback;
  const cv = $('cv'), ctx = cv.getContext('2d');
  HB.abq.paper.init(ctx);
  let W = 0, H = 0, g, keys = {}, pad = { burn: false, vent: false }, ap = null, beat = 0, cheer = 0;

  let guided = true, lastCue = null;
  document.documentElement.style.setProperty('--signal',T.lesson.pulseRate+'s');
  function resize() {
    const dpr = Math.min(T.maxDpr, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize); resize();

  function newGame(auto) {
    AU.reset(); keys={}; pad.burn=pad.vent=false; cheer=beat=capT=headT=0;
    for(const id of ['caption','headline']) {
      $(id).textContent=''; $(id).style.opacity=0;
    }
    g = S.create(HB.abq.level, (Math.random() * 1e9) | 0);
    g.aid.enabled = auto || guided;
    $('mode').hidden = !!auto;
    if(lastCue) $('b-'+lastCue).classList.remove('cue');
    lastCue = null;
    V.reset(); V.setScene(HB.abq.createScene(cv, HB.abq.level.scene));
    ap = auto ? HB.abq.autopilot.create() : null;
    $('result').hidden = true; $('scout').hidden = false; $('pad').hidden = true;
    caption('');
  }

  // ---------- Text ----------
  let capT = 0, headT = 0;
  function caption(t, secs) { const c = $('caption'); if (!t) { c.style.opacity = 0; return; } c.textContent = t; c.style.opacity = 1; capT = secs || F.captionTime; }
  function headline(t, color) { const h = $('headline'); h.textContent = t; h.style.color = color || '#2a1f17'; h.style.opacity = 1; h.style.transform = 'translate(-50%,-50%) rotate(-2deg) scale(1)'; headT = F.stampTime; }


  // ---------- Eingabe ----------
  function down(k) {
    AU.start();
    if (k === 'r') return newGame(false);
    if (k === 'a') return newGame(true);
    if (g.phase === 'scout') {
      if ([' ', 'enter', 'arrowup','w'].includes(k)) {
        S.launch(g); return g.aid.enabled;
      }
      if (k === 'p') return S.releasePibal(g);
    }
    if (g.phase === 'fly') {
      if ([' ','arrowup','w'].includes(k)) return S.press(g,'burn');
      if (k==='v' || k==='arrowdown') return S.press(g,'vent');
      if (k === 's' || k === 'b') S.dropSandbag(g);
      if (k === 'm') S.dropMarker(g);
    }
    if (g.phase === 'done' && (k === ' ' || k === 'enter')) newGame(false);
  }
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (k === 'enter' && e.target.tagName === 'BUTTON') return;
    if (!keys[k]) {
      const pulse=down(k);
      keys[k]=pulse?'pulse':true;
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => {
    keys = {}; pad.burn = pad.vent = false; AU.loops(false,false,0);
  });

  const hold = (id, field) => {
    const el = $(id);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); AU.start(); pad[field] = !S.press(g,field); el.setPointerCapture(e.pointerId); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { pad[field] = false; });
  };
  hold('b-burn', 'burn'); hold('b-vent', 'vent');
  $('mode').addEventListener('click', () => {
    guided = !guided; g.aid.enabled = guided;
    $('mode').textContent = guided ? 'Flughilfe' : 'Freie Fahrt';
    $('mode').setAttribute('aria-pressed',String(guided));
  });
  $('b-bag').addEventListener('click', () => S.dropSandbag(g));
  $('b-marker').addEventListener('click', () => S.dropMarker(g));
  $('b-restart').addEventListener('click', () => newGame(false));
  $('b-pibal').addEventListener('click', () => { AU.start(); S.releasePibal(g); });
  $('b-go').addEventListener('click', () => { AU.start(); S.launch(g); });

  // ---------- Ereignisse ----------
  function handle(e) {
    const b = g.st.balloon, L = g.L;
    switch (e.type) {
      case 'pibal': AU.blip('pibal'); break;
      case 'shift': AU.blip(e.direction>0?'north':'south'); break;
      case 'launch':
        $('mode').hidden=true; AU.blip('launch'); $('scout').hidden = true; $('pad').hidden = false; break;
      case 'sandbag': AU.blip('sandbag'); V.kick(); V.burst(b.x,b.altitude,'sand',F.bags); break;
      case 'thud': AU.blip('thud'); V.burst(e.x,0.5,'sand',F.bags); break;
      case 'marker': AU.blip('marker'); break;
      case 'markerLanded':
        if (e.hit) {
          AU.blip('hit'); headline(e.dist<=L.target.center?'Volltreffer!':'Treffer!', '#176344');
          V.stamp(g.marker.x,1); cheer=F.cheer;
        } else {
          AU.blip('miss');
          caption(g.marker.x>L.target.x?'Rechts vorbei!':'Links vorbei!');
        }
        break;
      case 'key':
        AU.blip('key'); headline('Schlüssel!', '#8c5100');
        V.stamp(L.pole.x,L.pole.h,true); cheer=F.cheer; break;
      case 'birds': AU.blip('birds'); V.burst(b.x,b.altitude+12,'feather',F.feathers); break;
      case 'touchdown':
        if (e.speed>F.bumpSpeed) {
          AU.blip('bump'); V.shake(Math.min(1,e.speed/F.bumpFull)); V.burst(b.x,1,'sand',F.bags);
        }
        break;
      case 'finish': finish(e.reason); break;
    }
  }

  const accidents = {
    strom:['zap','spark','Britzel!'], river:['splash','splash','Platsch!'],
    flugzeug:['crash','feather','Hoppla!'],
  };
  function finish(reason) {
    const b=g.st.balloon,r=g.result;
    $('pad').hidden=true;
    caption('');
    if(accidents[reason]) {
      const [sound,kind,title]=accidents[reason];
      AU.blip(sound); V.burst(b.x,reason==='river'?0:12+b.altitude,kind,F.particles);
      V.shake(1); headline(title,'#bd2821');
    } else if(r.stars===3) {
      AU.blip('win'); headline('Zuhause!', '#176344'); cheer=F.winCheer;
      V.stamp(b.x,3);
    } else {
      AU.blip('miss');
      headline(reason==='landed'?(r.soft?'Gelandet':'Rums!'):'Zu weit!');
    }
  }

  function advice(r) {
    if(r.reason==='river'||r.reason==='weg')return 'Unten treibt es dich nach links. Heize am Kreuz, damit du rechtzeitig in den Gegenwind steigst.';
    if(r.reason==='strom')return 'Vor der Leitung schon früh heizen. Wenn die Zeit knapp wird, gleich einen Sandsack abwerfen.';
    if(r.reason==='flugzeug'||r.reason==='berge')return 'Der obere Wind trägt dich nach rechts. Öffne das Ventil schon vor dem Pfahl.';
    if(!r.markerHit) {
      if(r.marker==null)return 'Über dem Kreuz fällt der Marker schon zu spät. Wirf ihn, wenn der Punkt im weißen Band liegt.';
      return g.marker.x>g.L.target.x?'Rechts vorbei. Lass den Marker auf dem Hinweg etwas später fallen.':
        'Links vorbei. Auf dem Hinweg etwas früher werfen. Der Wind trägt den Marker mit.';
    }
    if(!r.key)return 'Für den Schlüssel muss der Korb in den goldenen Ring. Achte beim Sinken auf die Punktspur.';
    if(!r.home)return r.x>g.L.field.x1?'Zu weit rechts. Öffne das Ventil früher, damit dich der untere Wind zurückträgt.':
      'Zu weit links. Bleib beim Rückweg etwas länger im oberen Wind.';
    if(!r.soft)return 'Der Brenner braucht Vorlauf. Zum sanften Landen schon beim Sinken kurz heizen.';
    if(g.aid.enabled)return 'Unten nach links, oben nach rechts, unten wieder heim. Schaffst du die Box auch ohne Flughilfe?';
    return r.sandbagsLeft===g.L.sandbags?'Die ganze Box, sanft gelandet und noch alle Säcke am Korb.':'Schaffst du die Box mit allen Säcken am Korb?';
  }
  function showResult() {
    const r=g.result, el=$('result');
    const title=r.stars===3?'Die Box geschafft!':({
      landed:r.home?'Wieder auf der Wiese':'Neben der Wiese',
      river:'Badefahrt im Rio Grande', strom:'Kurzschluss', flugzeug:'Federlesen',
      berge:'Ab in die Sandia-Berge', weg:'Zu weit nach Süden',
    })[r.reason];
    const row=(what,ok,how)=>`<div class="row"><span>${what}</span><b class="${ok?'hit':'miss'}">${how} ${ok?'★':'–'}</b></div>`;
    el.innerHTML=`<h2>${title}</h2>
      ${row('Kreuz',r.markerHit,!r.markerHit?'verfehlt':r.marker<=g.L.target.center?'mittig':'getroffen')}
      ${row('Schlüssel',r.key,!r.key?'verpasst':g.closest<T.route.poleCenter?'mittig':'erwischt')}
      ${row('Wiese',r.home,!r.home?'verpasst':r.soft?'sanft':'holprig')}
      <div class="lesson">${advice(r)}</div>
      <button id="b-again" class="light">Nochmal <kbd>R</kbd></button>
      <button id="b-demo">Vorführung</button>`;
    el.hidden=false;
    $('b-again').onclick=()=>newGame(false);
    $('b-demo').onclick=()=>newGame(true);
  }

  // Nähe ist nur Rückmeldung. Für einen Unfall gelten die Grenzen der Simulation.
  function tension(g) {
    if(g.phase!=='fly')return 0;
    const b=g.st.balloon,L=g.L,p=g.plane;
    const dx=(x0,x1)=>Math.max(0,x0-b.x,b.x-x1);
    let distance = Math.hypot(dx(L.river.x0,L.river.x1),b.altitude);
    for(const wire of L.lines) {
      const dh=Math.max(0,b.altitude-wire.h,wire.h-b.altitude-S.ENVELOPE_TOP);
      distance=Math.min(distance,Math.hypot(dx(wire.x0,wire.x1),dh));
    }
    if(p.wait<=0)distance=Math.min(distance,Math.hypot(p.x-b.x,p.alt-b.altitude-14));
    const obstacle=Math.max(0,1-distance/F.tensionRadius);
    const impact=b.vy<-T.route.soft?Math.max(0,1-b.altitude/F.dangerHeight):0;
    return Math.max(obstacle,impact);
  }

  // ---------- Schleife ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(T.maxFrame, (now - last) / 1000); last = now;
    if (ap) HB.abq.autopilot.control(ap, g);
    else {
      g.ctl.burner = g.phase === 'fly' && (keys[' ']===true || keys.arrowup===true || keys.w===true || pad.burn);
      g.ctl.vent = g.phase === 'fly' && (keys.arrowdown===true || keys.v===true || pad.vent);
    }
    S.frame(g, dt);
    for (const e of g.events) handle(e);
    g.events.length = 0;

    const b = g.st.balloon;
    if(g.phase==='done' && g.phaseT>=F.verdict && $('result').hidden)showResult();
    const risk=tension(g);
    V.warning(risk);
    beat-=dt;
    if(risk>F.warningMin && beat<=0) {
      beat=F.beat/(1+risk); AU.blip('beat');
    }
    const cue=g.aid.enabled ? g.aid.cue : null;
    if (cue!==lastCue) {
      if (lastCue) $('b-'+lastCue).classList.remove('cue');
      if (cue) { $('b-'+cue).classList.add('cue'); AU.blip('cue'); }
      lastCue=cue;
    }
    $('b-pibal').disabled = g.pibals.length >= T.launch.pilotLimit;
    $('b-burn').classList.toggle('on',g.phase==='fly' && g.st.controls.burner);
    $('b-vent').classList.toggle('on',g.phase==='fly' && g.st.controls.vent);
    g.cheer = cheer = Math.max(0, cheer - dt);
    const planeNear = g.phase!=='fly'||g.plane.wait > 0 ? 0 : Math.max(0, 1 - Math.abs(g.plane.x - b.x) / T.sound.planeRange);
    AU.loops(g.phase==='fly' && g.st.controls.burner, g.phase==='fly' && g.st.controls.vent, planeNear);

    $('bags').textContent = 'Sack ×' + g.sandbags; $('b-bag').disabled = g.sandbags === 0;
    $('b-marker').disabled = !!g.marker || b.onGround;
    capT -= dt; if (capT <= 0) $('caption').style.opacity = 0;
    headT -= dt; if (headT <= 0) $('headline').style.opacity = 0;

    V.updateCamera(g, W, H, dt);
    V.draw(ctx, g, W, H, dt);
    HB.abq.hud.draw(ctx, g, W, H, V);
    requestAnimationFrame(loop);
  }
  // Bildplatten und Wind werden bei HTTP im Hintergrund geladen. Im laufenden
  // Flug bleiben das Feld und die Messwerte dieser Runde unangetastet.
  HB.abq.modulesReady = function () {
    if(g.phase!=='scout')return;
    const field=HB.abq.createWindField(g.L.windProfile);
    const scene=HB.abq.createScene(cv,g.L.scene);
    g.wind=field;
    for(const i of Object.keys(g.known))g.known[i]=S.windAt(g,0,(Number(i)+0.5)*S.BAND);
    V.setScene(scene);
    return scene.ready;
  };
  newGame(false);
  requestAnimationFrame(loop);
})(globalThis.HB = globalThis.HB || {});
