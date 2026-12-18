// Verdrahtung: Eingaben, Spielschleife, Ereignisse → Klang, Effekte, Sätze, Ergebnis.
(function (HB) {
  'use strict';
  const T = HB.abq.tuning, S = HB.abq.sim, V = HB.abq.view, AU = HB.abq.audio, $ = (id) => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  HB.abq.paper.init(ctx);
  let W = 0, H = 0, g, keys = {}, pad = { burn: false, vent: false }, ap = null, told = {}, cheer = 0;

  let guided = true, lastCue = null;
  document.documentElement.style.setProperty('--signal',T.lesson.pulseRate+'s');
  function resize() {
    const dpr = Math.min(T.maxDpr, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize); resize();

  function newGame(auto) {
    g = S.create(HB.abq.level, (Math.random() * 1e9) | 0);
    g.aid.enabled = auto || guided;
    $('mode').hidden = !!auto;
    if(lastCue) $('b-'+lastCue).classList.remove('cue');
    lastCue = null;
    V.reset(); V.setScene(HB.abq.createScene(cv, HB.abq.level.scene));
    told = {}; ap = auto ? HB.abq.autopilot.create() : null;
    $('result').hidden = true; $('scout').hidden = false; $('pad').hidden = true;
    caption('');

  }

  // ---------- Text ----------
  let capT = 0, headT = 0;
  function caption(t, secs) { const c = $('caption'); if (!t) { c.style.opacity = 0; return; } c.textContent = t; c.style.opacity = 1; capT = secs || 5; }
  function headline(t, color) { const h = $('headline'); h.textContent = t; h.style.color = color || '#2a1f17'; h.style.opacity = 1; h.style.transform = 'translate(-50%,-50%) rotate(-2deg) scale(1)'; headT = 1.6; }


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
    if (g.phase === 'done' && (k === ' ' || k === 'enter') && g.phaseT > 1) newGame(false);
  }
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (k === 'enter' && e.target.tagName === 'BUTTON') return;
    if (!keys[k]) keys[k] = down(k) ? 'pulse' : true;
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
      case 'learned': break;
      case 'shift': AU.blip(e.direction>0?'north':'south'); break;
      case 'launch':
        $('mode').hidden=true; AU.blip('launch'); $('scout').hidden = true; $('pad').hidden = false; break;
      case 'liftoff': break;
      case 'sandbag': AU.blip('sandbag'); V.kick(); V.burst(b.x,b.altitude,'sand',10); break;
      case 'thud': AU.blip('thud'); V.burst(e.x, 0.5, 'sand', 14); break;
      case 'marker': AU.blip('marker'); break;
      case 'markerLanded':
        if (e.hit) { AU.blip('hit'); headline('Volltreffer!', '#1b7f3b'); V.burst(L.target.x, 1, 'confetti', 40); cheer = 2; }
        else { AU.blip('miss'); headline('Daneben!', '#d7263d'); caption(e.dist < 60 ? 'Knapp. Der Marker fällt schräg – er treibt im Wind mit.' : 'Weit daneben. Lass ihn früher fallen: Er fliegt mit deinem Schwung weiter.', 5); }
        break;
      case 'key': AU.blip('key'); headline('Schlüssel!', '#c08a00'); V.burst(L.pole.x, L.pole.h, 'confetti', 40); cheer = 2; break;
      case 'birds': AU.blip('birds'); V.burst(b.x, b.altitude + 12, 'feather', 8); break;
      case 'touchdown': if (e.speed > 1.2) { AU.blip('bump'); V.shake(Math.min(1, e.speed / 4)); } break;
      case 'finish': finish(e.reason); break;
    }
  }

  function finish(reason) {
    const b = g.st.balloon, r = g.result;
    if (reason === 'strom') { AU.blip('zap'); V.burst(b.x, b.altitude + 12, 'spark', 60); V.shake(1); headline('Strom!', '#d7263d'); }
    else if (reason === 'river') { AU.blip('splash'); V.burst(b.x, 0, 'splash', 50); headline('Platsch!', '#2e86ab'); }
    else if (reason === 'flugzeug') { AU.blip('crash'); V.shake(1); V.burst(b.x, b.altitude + 14, 'feather', 30); headline('Huch!', '#d7263d'); }
    else if (reason === 'landed') { if (r.home) { AU.blip('win'); headline('Zuhause!', '#1b7f3b'); cheer = 4; V.burst(b.x, 3, 'confetti', 60); } else { AU.blip('bump'); headline('Gelandet', '#2a1f17'); } }
    else { AU.blip('miss'); headline('Zu weit!', '#d7263d'); }
    setTimeout(showResult, 2600);
  }

  const TITLES = {
    landed: (r) => r.home ? 'Zurück auf der Wiese!' : 'Gelandet – nur nicht auf der Wiese',
    river: () => 'Im Rio Grande gelandet', strom: () => 'In die Stromleitung gefahren',
    flugzeug: () => 'Fast ins Flugzeug', berge: () => 'Ab in die Sandia-Berge', weg: () => 'Zu weit nach Süden',
  };
  const LESSONS = {
    landed: (r) => r.home ? 'Genau so fahren Piloten in Albuquerque die „Box“: unten mit dem Wind nach Süden, oben zurück nach Norden. Lenken kann man nur über die Höhe.' : 'Ein Ballon landet, wo der Wind ihn hinträgt. Wer früh die richtige Höhe wählt, landet, wo er will.',
    river: () => 'Unten weht es nach Süden, und zwar die ganze Zeit. Wer zu lange tief bleibt, landet im Fluss.',
    strom: () => 'Stromleitungen sind bei echten Ballonfahrten die häufigste Unfallursache. Weil der Ballon so träge reagiert, muss man früh hochheizen.',
    flugzeug: () => 'Ganz oben ist Luftraum für Flugzeuge. Die gute Windschicht liegt viel tiefer.',
    berge: () => 'Oben weht es nach Norden. Wer nicht rechtzeitig sinkt, treibt immer weiter.',
    weg: () => 'Unten weht es nach Süden. Um zurückzukommen, musst du in die obere Schicht steigen.',
  };
  function showResult() {
    if (g.phase !== 'done') return;
    const r = g.result, el = $('result');
    const row = (label, ok, note) => `<div class="row"><span>${label}</span><span>${ok ? '<span class="star">★</span>' : '–'} ${note || ''}</span></div>`;
    el.innerHTML = `<h2>${TITLES[r.reason](r)}</h2>
      ${row('Marker aufs Kreuz', r.markerHit, r.marker == null ? 'nicht geworfen' : r.markerHit ? 'getroffen' : 'daneben')}
      ${row('Autoschlüssel', r.key, r.key ? 'geschnappt' : 'verpasst')}
      ${row('Zurück auf der Wiese', r.home, r.home ? (r.soft ? 'sanft' : 'holprig') : '')}
      <div class="lesson">${LESSONS[r.reason](r)}</div>
      <div class="legend"><span style="color:#e94f37">—— deine Fahrt</span></div>
      <button id="b-again" class="light">Nochmal <kbd>R</kbd></button> <button id="b-demo">Vorführung ansehen</button>`;
    el.hidden = false; $('pad').hidden = true;
    $('b-again').onclick = () => newGame(false); $('b-demo').onclick = () => newGame(true);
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
    const planeNear = g.plane.wait > 0 ? 0 : Math.max(0, 1 - Math.abs(g.plane.x - b.x) / T.sound.planeRange);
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
  newGame(false);
  requestAnimationFrame(loop);
})(globalThis.HB = globalThis.HB || {});
