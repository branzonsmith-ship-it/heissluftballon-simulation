// Verdrahtung: Eingaben, Spielschleife, Ereignisse → Klang, Effekte, Sätze, Ergebnis.
(function (HB) {
  'use strict';
  const T = HB.abq.tune, S = HB.abq.sim, V = HB.abq.view, AU = HB.abq.audio, $ = (id) => document.getElementById(id);
  const E = T.feedback;
  const cv = $('cv'), ctx = cv.getContext('2d');
  const Replay = HB.abq.replay;
  let scene, focused = true, archive, player = null, quiet = false;
  function setQuiet(on) {
    quiet = on;
    document.body.classList.toggle('quiet', quiet);
  }
  let ignition = 0, assist = T.trim.enabled, trim, aim, aimTime, lastCue = '';
  let details = false, pulse = 0, message = '', messageTime = 0;
  function toggleInfo() {
    details = !details; $('info').setAttribute('aria-pressed', details);
  }
  $('info').onclick = toggleInfo;
  function toggleSound() {
    AU.start();
    const muted = AU.mute();
    $('sound').setAttribute('aria-pressed', muted);
    $('sound').setAttribute('aria-label', muted ? 'Ton einschalten' : 'Stummschalten');
  }
  $('sound').onclick = toggleSound;
  AU.bind();
  document.documentElement.style.setProperty('--fade', E.fade + 's');
  let W = 0, H = 0, g, keys = {}, pad = { burn: false, vent: false }, ap = null;

  // Der Wechsel zwischen den Versuchen erfordert keine neue Seite.
  const Lessons=HB.abq.lessons, survey=HB.abq.survey;
  let load=HB.abq.level.sandbags, prior=null;
  let freeLevel=null,sceneDef=null;
  HB.abq.regions.bind(level=>{ freeLevel=level; select('free'); });
  let exercise=null, route=Lessons.entry(), menu=false;
  function showMenu(open) {
    menu=open;
    AU.menu(open);
    $('flights').hidden=!open;
    $('menu').setAttribute('aria-expanded',open);
    if(open) {
      setQuiet(false);
      keys={}; pad.burn=pad.vent=false; AU.loops(false,false,0);
      $('flights').scrollTop=0;
      $('back').focus();
    } else $('cv').focus();
  }
  $('menu').onclick=()=>showMenu(true);
  $('back').onclick=()=>showMenu(false);
  for(const id of Lessons.order) $('go-'+id).onclick=()=>select(id);
  function select(id) {
    if(menu)showMenu(false);
    route=id;
    newGame(false);
  }
  function tryAction() {
    AU.start();
    if(exercise.finished)return select(Lessons.next(exercise));
    Lessons.act(exercise);
  }
  $('exercise-act').onclick=tryAction;
  function lessonLoop(dt) {
    const p=exercise,b=g.st.balloon;
    const finished=p.finished;
    Lessons.frame(p,dt);
    for(const e of g.events) {
      if(e.type==='sandbag') { AU.blip('sandbag'); V.burst(b.x,b.altitude,'sand',E.dust); }
      if(e.type==='touchdown') { AU.blip('bump'); V.bump(Math.min(1,e.speed/E.fullBump)); }
    }
    g.events.length=0;
    if(!finished && p.success) AU.blip('hit');
    AU.sky(g);
    AU.loops(focused && g.ctl.burner && !g.trimming,focused && g.ctl.vent && !g.trimming,0);
    const action=Lessons.button(p), caption=Lessons.prompt(p);
    $('exercise-act').disabled=p.acted && !p.finished;
    $('exercise-act').hidden=!action;
    $('exercise-key').textContent=p.finished?'↵':p.id==='weight'?'S':'↑';
    if($('exercise-label').textContent!==action)$('exercise-label').textContent=action;
    if($('caption').textContent!==caption)$('caption').textContent=caption;
    V.respond(g,dt);
    V.updateCamera(g,W,H,dt);
    V.draw(ctx,g,W,H,dt,true);
    if(!quiet)Lessons.draw(ctx,p,W,H,V);
  }

  function resize() {
    const dpr = Math.min(T.camera.pixelRatio, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize); resize();

  function newGame(auto) {
    if(auto)route='box';
    AU.reset();
    archive = Replay.create(); player = null; $('playback').hidden = true; setQuiet(false);
    AU.loops(false, false, 0);
    ignition = pulse = messageTime = 0; keys = {}; pad.burn = pad.vent = false;
    $('info').hidden = false;
    const level=route==='free'?freeLevel:HB.abq.level;
    exercise=level.free || route==='box'?null:Lessons.create(route,level);
    g=exercise?.g || S.create(level, (Math.random() * 1e9) | 0);
    if(!exercise && !auto) {
      S.setLoad(g,load);
      if(!g.L.free)g.previous=prior;
    }
    $('load').textContent='Ballast · '+g.sandbags*g.L.sandbagKg+' kg';
    $('b-pibal').innerHTML='<kbd>P</kbd>Windsonde';
    $('b-load').hidden=!!auto;
    trim = assist && !auto ? HB.abq.trim.create() : null;
    aim = null; aimTime = 0;
    $('assist').hidden = !!auto;
    $('assist').setAttribute('aria-pressed', assist);
    $('mode').textContent = assist ? 'Höhenhilfe' : 'Handflug';
    if (level.scene!==sceneDef) {
      sceneDef=level.scene; scene=HB.abq.createScene(cv,sceneDef);
    }
    V.reset(); V.setScene(scene);
    ap = auto ? HB.abq.autopilot.create() : null;
    $('result').hidden = true; $('scout').hidden = false; $('pad').hidden = true; $('reset').hidden = true;
    $('caption').textContent = '';
    $('b-pibal').disabled = false;
    $('exercise').hidden=!exercise;
    $('menu').hidden=false;
    if(exercise) {
      $('scout').hidden=true; $('assist').hidden=true; $('info').hidden=true;
      $('reset').hidden=false;
    }
  }

  function notice(text) {
    message = text; messageTime = E.notice;
  }

  // ---------- Eingabe ----------
  function weigh() {
    if(ap || !S.setLoad(g,g.sandbags%g.capacity+1))return;
    load=g.sandbags;
    $('load').textContent='Ballast · '+load*g.L.sandbagKg+' kg';
    const gap=g.st.derived.equilibriumTemp-g.st.balloon.innerTemp;
    notice(load+(load===1?' Sack':' Säcke')+'    ·    Noch '+gap.toFixed(1).replace('.',',')+' °C bis zum Schweben');
  }
  function readWind() {
    if(ap || g.phase==='done')return;
    if(g.phase==='scout')S.releasePibal(g);
    survey.pulse(g);
  }
  $('b-load').onclick=weigh;
  $('b-survey').onclick=readWind;
  function ignite() {
    S.launch(g);
    if(g.scan)g.scan.age=Math.max(g.scan.age,T.survey.hold-T.survey.fade);
    $('assist').hidden = true;
    messageTime=0;
    ignition = T.start.impulse;
  }

  function toggleAssist() {
    if (g.phase !== 'scout' || ap) return;
    assist = !assist; trim = assist ? HB.abq.trim.create() : null;
    $('assist').setAttribute('aria-pressed', assist);
    $('mode').textContent = assist ? 'Höhenhilfe' : 'Handflug';
  }
  $('assist').onclick = toggleAssist;
  function choose(dir) {
    if (g.phase !== 'fly') return;
    if (trim) HB.abq.trim.choose(trim, dir, g.phaseT);
    else pulse = dir * T.feel.tap; // Auch zwei Tastaturereignisse zwischen zwei Bildern ergeben einen kurzen Ventil- oder Feuerstoß.
  }
  function down(k) {
    AU.start();
    if(k==='f' || (menu && k==='escape'))return showMenu(!menu);
    if(['1','2','3','4'].includes(k))return select(Lessons.order[Number(k)-1]);
    if(menu)return;
    if (k === 'r') return newGame(false);
    if (k === 'q') return toggleSound();
    if (k === 'h') return setQuiet(!quiet);
    if (player) {
      if (k === 'l' || k === 'escape') stopReplay();
      else if (k === ' ') togglePause();
      else if (k === 'arrowleft' || k === 'arrowright') Replay.skip(player, k === 'arrowleft' ? -1 : 1);
      return;
    }
    if (k === 'l' && g.phase === 'done') return startReplay();
    if (k === 'i' && !exercise && g.phase !== 'done') return toggleInfo();
    if (k === 'a') return newGame(true);
    if(exercise) {
      const advance=exercise.finished && [' ','enter','arrowup'].includes(k);
      const act=exercise.id==='weight' ? ['s','b'].includes(k) : [' ','enter','arrowup','w'].includes(k);
      if(advance || (!exercise.finished && act))tryAction();
      return;
    }
    if (k==='p' || k==='e')return readWind();
    if (g.phase === 'scout') {
      if ([' ', 'enter', 'arrowup', 'w'].includes(k)) return ignite();
      if (k === 'g') return weigh();
      if (k === 't') return toggleAssist();
    }
    if (g.phase === 'fly') {
      if ([' ', 'arrowup', 'w'].includes(k)) choose(1);
      if (k === 'v' || k === 'arrowdown') choose(-1);
      if (k === 's' || k === 'b') S.dropSandbag(g);
      if (k === 'm') S.dropMarker(g);
    }
    if (g.phase === 'done' && (k === ' ' || k === 'enter')) newGame(false);
  }
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if(menu && e.target.tagName==='SELECT' && k!=='escape')return;
    if(menu && k===' ')return;
    if ([' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
    if (!g) return;
    if (k === 'enter' && e.target.tagName === 'BUTTON') return;
    if (!e.repeat && !keys[k]) down(k);
    keys[k] = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('focus', () => { focused = true; AU.focus(true); });
  window.addEventListener('blur', () => { focused = false; AU.focus(false); keys = {}; pad.burn = pad.vent = false; pulse = 0; AU.loops(false, false, 0); });

  const hold = (id, field) => {
    const el = $(id);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); AU.start(); choose(field === 'burn' ? 1 : -1); pad[field] = true; el.setPointerCapture(e.pointerId); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { pad[field] = false; });
  };
  hold('b-burn', 'burn'); hold('b-vent', 'vent');
  $('b-bag').addEventListener('click', () => S.dropSandbag(g));
  $('b-marker').addEventListener('click', () => S.dropMarker(g));
  $('b-pibal').addEventListener('click', () => { AU.start(); readWind(); });
  // Der Startknopf verschwindet beim Druck. Ein einzelner Feuerstoß reicht zum Abheben.
  $('b-go').addEventListener('click', () => { AU.start(); if (g.phase === 'scout') ignite(); });
  $('reset').onclick = () => newGame(false);

  // ---------- Ereignisse ----------
  function handle(e) {
    const b = g.st.balloon, L = g.L;
    switch (e.type) {
      case 'pibal':
        if(!ap) {
          AU.blip('pibal');
          if(g.phase==='scout' && g.previous && !g.scan)survey.pulse(g);
        }
        if(g.pibals.length>=T.start.probes)$('b-pibal').innerHTML='<kbd>P</kbd>Wind lesen';
        break;
      case 'launch':
        $('scout').hidden = true; $('pad').hidden = false; $('reset').hidden = false;
        break;
      case 'danger': AU.blip('danger'); break;
      case 'sandbag':
        AU.blip('sandbag'); V.burst(b.x, b.altitude, 'sand', E.dust);
        notice('−' + L.sandbagKg + ' kg    ·    Die Gewichtskraft sinkt sofort.');
        break;
      case 'thud': AU.blip('thud'); V.burst(e.x, 0, 'sand', E.sand); break;
      case 'marker': AU.blip('marker'); break;
      case 'markerLanded':
        AU.blip(e.hit ? 'hit' : 'miss');
        V.burst(g.marker.x, 0, 'sand', E.dust);
        notice((e.hit ? 'Treffer' : 'Daneben') + '    ·    ' + metres(e.dist) + ' vom Kreuz');
        break;
      case 'key':
        AU.blip('key'); notice('Messwagen aufgeschlossen.');
        break;
      case 'touchdown':
        if (e.speed > E.bump) {
          AU.blip('bump'); V.bump(Math.min(1, e.speed / E.fullBump));
          V.burst(b.x, 0, 'sand', E.dust);
        }
        break;
      case 'finish': finish(e.reason); break;
    }
  }

  const metres = n => Math.abs(n).toFixed(1).replace('.', ',') + ' m';
  function finish(reason) {
    const b = g.st.balloon;
    if(!g.L.free && !ap)prior=survey.remember(g);
    $('pad').hidden = true; $('info').hidden = true; setQuiet(false);
    if (reason === 'strom') {
      AU.blip('zap'); V.bump(1);
      V.burst(b.x, b.altitude + T.world.envelope / 2, 'spark', E.sparks);
    } else if (reason === 'river') {
      AU.blip('splash'); V.burst(b.x, 0, 'splash', E.splash);
    } else if (reason === 'flugzeug') {
      AU.blip('crash'); V.bump(1);
      V.burst(b.x, b.altitude + T.world.envelope / 2, 'feather', E.sparks);
    } else AU.blip(g.result.home ? 'win' : reason === 'landed' ? 'tumble' : 'miss');
  }

  function tip(r) {
    if (r.reason === 'strom') return 'Über die Leitung kommst du nur, wenn du schon vorher heizt.';
    if (r.reason === 'river' || r.reason === 'weg') return 'Nach dem Abwurf heizen. Erst weiter oben trägt dich der Wind zurück.';
    if (r.reason === 'flugzeug' || r.reason === 'berge') return 'Am Mast das Ventil öffnen. Unten trägt dich der Wind zurück.';
    if (!r.markerHit) return r.marker == null ? 'Sobald der Ring im Kreuz liegt, den Marker werfen.' :
      g.marker.x < g.L.target.x ? 'Der Wind trägt den Marker mit. Beim nächsten Mal früher werfen.' : 'Den Marker etwas später werfen, wenn der Ring im Kreuz liegt.';
    if (!r.key) return 'In der Höhe am Mast vorbeifahren, dann zum Schlüssel hinunter.';
    if (!r.home) return r.x < 0 ? 'Der Korb sinkt mit Verzögerung. Früher das Ventil öffnen.' : 'Erst näher an der Fahne zur Landung ansetzen.';
    if (!r.soft) return r.sandbagsLeft ?
      'Beim nächsten Anflug einen Sandsack abwerfen, sobald der Korb sinkt.' :
      'Heb dir einen Sandsack auf. Er bremst den Fall beim Landeanflug.';
    return '';
  }

  function showResult() {
    const r = g.result, el = $('result');
    const marker = r.marker == null ? 'kein Abwurf' : metres(r.marker) + ' vom Kreuz';
    const landing = r.reason === 'landed' ? metres(r.x) + ' vom Start' : 'außerhalb des Felds';
    const touchdown = r.speed == null ? '' : '　·　' + (r.soft ? 'sanft' : 'hart') + ' mit ' + r.speed.toFixed(2).replace('.', ',') + ' m/s';
    const previous=g.previous?.result;
    const reserve=(r.sandbagsLeft*g.L.sandbagKg)+' kg Ballast übrig';
    const delta=previous?.speed!=null && r.speed!=null ? (r.speed-previous.speed) : null;
    const comparison=delta!=null && Math.abs(delta)>=.01 ?
      '　·　'+Math.abs(delta).toFixed(2).replace('.',',')+' m/s '+(delta<0?'langsamer':'schneller')+' aufgesetzt als zuvor':'';
    const ending = {
      river: 'Tiefgang statt Auftrieb.',
      strom: 'Der Strom ist weg.',
      flugzeug: 'Die Flugsicherung hätte eine Frage.',
      weg: 'Es geht noch eine ganze Weile so weiter.',
      berge: 'Hinter dem Berg kommt noch einer.',
    };
    const status = ending[r.reason] || (r.stars === 3 ? 'Wieder am Start.' :
      !r.soft ? 'Die Bodenprobe ist abgeschlossen.' : r.stars + ' von 3 Zielen');
    const freeReport='<p class="lead">'+(r.reason==='landed'?'Landung':'Ende der Strecke')+'</p>'+
      '<p class="facts">'+metres(r.x)+' vom Start　·　'+metres(g.st.balloon.maxAltitude)+' Gipfelhöhe'+touchdown+'</p>';
    el.innerHTML = `<div class="report">${g.L.free ? freeReport : `
        <p class="lead">${status}</p>
        <p class="facts">${marker}　·　${r.key ? 'Schlüssel an Bord' : 'Schlüssel am Messwagen'}　·　${landing}${touchdown}</p>
        <p class="facts">${reserve}${comparison}</p>
        <p>${tip(r)}</p>`}
      </div>
      <div class="tools"><button id="b-again"><kbd>R</kbd>Nochmal</button><button id="b-replay"><kbd>L</kbd>Wiederholung</button><button id="b-demo"><kbd>A</kbd>Vorführung</button></div>`;
    el.hidden = false; $('reset').hidden = true;
    $('b-again').onclick = () => newGame(false);
    $('b-replay').onclick = startReplay;
    $('b-demo').onclick = () => newGame(true);
  }

  // Die Hinweise markieren nur ein Bedienfeld. Keine Aktion erfolgt ohne Eingabe.
  function cues(g, b, dt) {
    let next = '';
    aimTime -= dt;
    if(g.phase==='scout' && !ap)next='go';
    if (g.phase === 'fly' && !g.L.free) {
      if (!g.marker && !b.onGround && Math.abs(b.x - g.L.target.x) < g.L.marker.sight) {
        if (aimTime <= 0 || !aim) { aim = S.impact(g); aimTime = g.L.marker.every; }
        if (aim.hit) next = 'marker';
      } else aim = null;
      if (trim && (g.marker?.landed || (!g.marker && b.x < g.L.target.x - g.L.target.r))) {
        if (!g.key && trim.target < T.trim.windChange && b.x < g.L.target.x + T.trim.climbCue) next = 'burn';
        if (!g.key && trim.target >= T.trim.windChange && b.x >= g.L.pole.x + T.trim.descendOffset) next = 'vent';
        if (g.key && trim.target > 0 && b.x <= T.trim.landAt) next = 'vent';
        // Genau ein Hinweis im letzten Sinkflug, auch mit kleiner Startbeladung.
        if (g.key && trim.target < 0 && !b.onGround && b.vy <= -g.L.trialBrake &&
            g.sandbags && !g.drops.some(d=>d.time>=g.keyAt)) next='bag';
      }
    } else aim = null;
    messageTime = Math.max(0, messageTime - dt);
    let note = '';
    if (g.phase === 'fly') {
      const wind = S.windAt(g, b.x, b.altitude);
      if (next === 'marker') note = 'Jetzt abwerfen';
      else if (next === 'bag') note = 'S    Einen Sack abwerfen und sanfter landen';
      else if (next === 'vent') note = g.key ? '↓    Zur Landung sinken' : '↓    Zum Schlüssel sinken';
      else if (next === 'burn') note = '↑    Zum Gegenwind aufsteigen';
      else if (messageTime > 0) note = message;
      else if (g.phaseT < T.cue.firstClimb) {
        if (b.onGround) note = 'Zuerst wird die Luft warm.';
        else if (b.vy > T.cue.coast && archive.cut) note = 'Flamme aus. Der Ballon steigt weiter.';
      }
      else if (aim && !g.marker) note = 'Der Ring zeigt den Aufschlag.';
      else if (!trim && g.marker?.landed && !g.key && wind < 0 && b.x < 0) note = 'Oben weht der Wind zurück.';
      else if (!g.key && g.marker?.landed && wind > 0 && b.vx < 0) note = 'Der Wind dreht vor dem Ballon.';
      else if (!trim && g.key) note = 'Zwischen den Windsäcken landen.';
      else if (!trim && b.x >= g.L.pole.x && !g.key) note = 'Zum Schlüssel sinken.';
      if (ap) note = 'Vorführung';
    }
    if(g.L.free && g.phase!=='done')note=messageTime>0?message:g.L.label;
    if(g.phase==='scout' && messageTime>0)note=message;
    else if(g.scan && g.previous && !next && !messageTime)note='Gold    ·    Letzter Flug';
    if ($('caption').textContent !== note) $('caption').textContent = note;
    if (next !== lastCue) {
      if (lastCue) $('b-' + lastCue).classList.remove('cue');
      if (next) $('b-' + next).classList.add('cue');
      if (next === 'marker' && !ap) AU.blip('lock');
      lastCue = next;
    }
  }

  // Die Kamera bleibt nach der Rückfahrt stehen. In der Gesamtansicht entsteht die Route von neuem.
  function startReplay() {
    if (!archive.finished || player) return;
    player = Replay.play(archive);
    $('playback').hidden = false; $('result').hidden = true; $('reset').hidden = true;
    $('transport').textContent = 'Pause';
    AU.start(); V.reset();
  }
  function stopReplay() {
    player = null; setQuiet(false); $('playback').hidden = true;
    $('caption').textContent = '';
    AU.loops(false, false, 0); V.reset();
    g.phaseT = Math.max(g.phaseT, T.camera.reveal + T.camera.pullback);
    showResult();
  }
  function togglePause() {
    if (!player) return;
    player.paused = !player.paused;
    $('transport').textContent = player.paused ? 'Weiter' : 'Pause';
  }
  $('pause').onclick = togglePause;
  $('close').onclick = stopReplay;
  $('prev').onclick = () => Replay.skip(player, -1);
  $('next').onclick = () => Replay.skip(player, 1);

  function playback(dt) {
    if (!player.paused) player.at += dt * T.replay.rate;
    if (player.at > player.end + T.replay.hold * T.replay.rate) { stopReplay(); return; }
    const p = Replay.sample(player, g);
    const step = player.paused ? 0 : dt;
    $('caption').textContent = 'Wiederholung    ·    ' + Replay.note(player, p);
    V.respond(p, step);
    V.updateCamera({...g, phaseT: T.camera.reveal + T.camera.pullback}, W, H, dt);
    V.draw(ctx, p, W, H, step);
    if (!quiet) HB.abq.hud.draw(ctx, p, W, H, V);
    const hear = !player.paused && focused && !p.trimming;
    AU.loops(hear && p.ctl.burner, hear && p.ctl.vent, 0);
    AU.sky(player.paused ? g : p);
  }

  // ---------- Schleife ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(T.clock.maxFrame, (now - last) / 1000); last = now;
    if (menu) { requestAnimationFrame(loop); return; }
    if (exercise) { lessonLoop(dt); requestAnimationFrame(loop); return; }
    if (player) { playback(dt); requestAnimationFrame(loop); return; }
    const b = g.st.balloon;
    if (ap) { HB.abq.autopilot.control(ap, g); g.trimming = true; }
    else {
      const burn = !!(ignition > 0 || keys[' '] || keys['arrowup'] || keys['w'] || pad.burn || pulse > 0);
      const vent = !!(keys['arrowdown'] || keys['v'] || pad.vent || pulse < 0);
      const active = g.phase === 'fly';
      const correction = trim && active && HB.abq.trim.control(trim, b.altitude, b.vy, g.phaseT, g.L.timeScale);
      g.ctl.burner = active && !vent && (burn || !!correction?.burner);
      g.ctl.vent = active && (vent || (!burn && !!correction?.vent));
      // Einzelne kurze Korrekturen der Höhenhilfe sollen weder rattern noch blitzen.
      g.trimming = !!correction && !burn && !vent && g.phaseT >= trim.pulseUntil;
    }
    ignition = Math.max(0, ignition - dt);
    pulse = Math.sign(pulse) * Math.max(0, Math.abs(pulse) - dt);
    S.frame(g, dt);
    survey.tick(g,dt);
    Replay.record(archive, g);
    for (const e of g.events) handle(e);
    g.events.length = 0;

    cues(g, b, dt);
    if (g.phase === 'done' && g.phaseT >= E.resultDelay && $('result').hidden) showResult();
    const planeNear = g.plane.wait > 0 ? 0 : Math.max(0, 1 - Math.abs(g.plane.x - b.x) / T.sound.plane.range);
    const flying = g.phase === 'fly';
    const fire = flying && g.ctl.burner && !g.trimming;
    const vent = flying && g.ctl.vent && !g.trimming;
    AU.sky(g);
    AU.loops(focused && fire, focused && vent, focused && flying ? planeNear : 0);

    $('b-burn').setAttribute('aria-pressed', fire);
    $('b-vent').setAttribute('aria-pressed', vent);
    const bags = 'Ballast ' + g.sandbags;
    if ($('bags').textContent !== bags) $('bags').textContent = bags;
    $('b-bag').disabled = g.sandbags === 0;
    $('b-marker').disabled = !!g.marker || b.onGround;
    $('b-marker').hidden = !!g.marker || !!g.L.free;

    V.respond(g, dt);
    V.updateCamera(g, W, H, dt);
    V.draw(ctx, g, W, H, dt, quiet);
    if (!quiet) HB.abq.hud.draw(ctx, g, W, H, V, aim, trim, details);
    requestAnimationFrame(loop);
  }
  // Start: sofort über file:// (dort laden keine ES-Module), sonst sobald game/modules.mjs die echten Module eingesetzt hat
  let started = false;
  HB.abq.start = function () { if (started) return; started = true; newGame(false); requestAnimationFrame(loop); };
  if (location.protocol === 'file:' && !globalThis.HB_PACKAGE) HB.abq.start();
  else setTimeout(HB.abq.start, T.clock.loadTimeout * 1000);
})(globalThis.HB = globalThis.HB || {});
