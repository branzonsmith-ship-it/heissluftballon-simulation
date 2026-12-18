// Verdrahtung: Eingaben, Spielschleife, Ereignisse → Klang, Effekte, Sätze, Ergebnis.
(function (HB) {
  'use strict';
  const T = HB.abq.tune, S = HB.abq.sim, V = HB.abq.view, AU = HB.abq.audio, $ = (id) => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  HB.abq.paper.init(ctx);
  let ignition = 0, assist = T.trim.enabled, trim, aim, aimTime, lastCue = '';
  document.documentElement.style.setProperty('--beat', T.cue.blink + 's');
  let W = 0, H = 0, g, keys = {}, pad = { burn: false, vent: false }, ap = null, told = {}, cheer = 0;

  function resize() {
    const dpr = Math.min(T.camera.pixelRatio, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize); resize();

  function newGame(auto) {
    AU.loops(false, false, 0);
    ignition = 0; cheer = 0; keys = {}; pad.burn = pad.vent = false;
    $('headline').style.opacity = 0;
    g = S.create(HB.abq.level, (Math.random() * 1e9) | 0);
    trim = assist && !auto ? HB.abq.trim.create() : null;
    aim = null; aimTime = 0;
    $('assist').hidden = !!auto;
    $('assist').setAttribute('aria-pressed', assist);
    V.reset(); V.setScene(HB.abq.createScene(cv, HB.abq.level.scene));
    told = {}; ap = auto ? HB.abq.autopilot.create() : null;
    $('result').hidden = true; $('scout').hidden = false; $('pad').hidden = true; $('reset').hidden = true;
    caption('');
    $('b-pibal').disabled = false;
  }

  // ---------- Text ----------
  let capT = 0, headT = 0;
  function caption(t, secs) { const c = $('caption'); if (!t) { c.style.opacity = 0; return; } c.textContent = t; c.style.opacity = 1; capT = secs || 5; }
  function headline(t, color) { const h = $('headline'); h.textContent = t; h.style.color = color || '#2a1f17'; h.style.opacity = 1; h.style.transform = 'translate(-50%,-50%) rotate(-2deg) scale(1)'; headT = 1.6; }
  function once(id, t, secs) { if (told[id]) return; told[id] = true; caption(t, secs); }

  // ---------- Eingabe ----------
  function ignite() {
    S.launch(g);
    $('assist').hidden = true;
    ignition = T.start.impulse;
  }

  function toggleAssist() {
    if (g.phase !== 'scout' || ap) return;
    assist = !assist; trim = assist ? HB.abq.trim.create() : null;
    $('assist').setAttribute('aria-pressed', assist);
  }
  $('assist').onclick = toggleAssist;
  function choose(dir) {
    if (trim && g.phase === 'fly') HB.abq.trim.choose(trim, dir, g.phaseT);
  }
  function down(k) {
    AU.start();
    if (k === 'r') return newGame(false);
    if (k === 'a') return newGame(true);
    if (g.phase === 'scout') {
      if ([' ', 'enter', 'arrowup', 'w'].includes(k)) return ignite();
      if (k === 'p') return S.releasePibal(g);
      if (k === 't') return toggleAssist();
    }
    if (g.phase === 'fly') {
      if ([' ', 'arrowup', 'w'].includes(k)) choose(1);
      if (k === 'v' || k === 'arrowdown') choose(-1);
      if (k === 's' || k === 'b') S.dropSandbag(g);
      if (k === 'm') S.dropMarker(g);
    }
    if (g.phase === 'done' && (k === ' ' || k === 'enter') && g.phaseT > 1) newGame(false);
  }
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
    if (!e.repeat && !keys[k]) down(k);
    keys[k] = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => { keys = {}; pad.burn = pad.vent = false; AU.loops(false, false, 0); });

  const hold = (id, field) => {
    const el = $(id);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); AU.start(); choose(field === 'burn' ? 1 : -1); pad[field] = true; el.setPointerCapture(e.pointerId); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { pad[field] = false; });
  };
  hold('b-burn', 'burn'); hold('b-vent', 'vent');
  $('b-bag').addEventListener('click', () => S.dropSandbag(g));
  $('b-marker').addEventListener('click', () => S.dropMarker(g));
  $('b-pibal').addEventListener('click', () => { AU.start(); S.releasePibal(g); });
  // Der Startknopf verschwindet beim Druck. Ein einzelner Feuerstoß reicht zum Abheben.
  $('b-go').addEventListener('click', () => { AU.start(); if (g.phase === 'scout') ignite(); });
  $('reset').onclick = () => newGame(false);

  // ---------- Ereignisse ----------
  function handle(e) {
    const b = g.st.balloon, L = g.L;
    switch (e.type) {
      case 'pibal': if (!ap) AU.blip('pibal'); $('b-pibal').disabled = g.pibals.length >= T.start.probes; break;
      case 'learned': break;
      case 'launch':
        $('scout').hidden = true; $('pad').hidden = false; $('reset').hidden = false; break;
      case 'liftoff': once('liftoff', 'Abgehoben. Spürst du den Wind? Nein – du treibst mit ihm. Die Flocken neben dir stehen still.', 6); break;
      case 'sandbag': AU.blip('sandbag'); V.burst(b.x, b.altitude, 'sand', 10); caption('Sandsack weg: sofort leichter. Das ist deine einzige schnelle Korrektur.', 4); break;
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
    el.hidden = false; $('pad').hidden = true; $('reset').hidden = true;
    $('b-again').onclick = () => newGame(false); $('b-demo').onclick = () => newGame(true);
  }

  // Die Hinweise markieren nur ein Bedienfeld. Keine Aktion erfolgt ohne Eingabe.
  function cues(g, b, dt) {
    let next = '';
    aimTime -= dt;
    if (g.phase === 'fly') {
      if (!g.marker && !b.onGround && Math.abs(b.x - g.L.target.x) < g.L.marker.sight) {
        if (aimTime <= 0 || !aim) { aim = S.impact(g); aimTime = g.L.marker.every; }
        if (aim.hit) next = 'marker';
      } else aim = null;
      if (trim && g.marker?.landed) {
        if (!g.key && trim.target < T.trim.windChange && b.x < g.L.target.x + T.trim.climbCue) next = 'burn';
        if (!g.key && trim.target >= T.trim.windChange && b.x >= g.L.pole.x + T.trim.descendOffset) next = 'vent';
        if (g.key && trim.target > 0 && b.x <= T.trim.landAt) next = 'vent';
      }
    } else aim = null;
    if (next !== lastCue) {
      if (lastCue) $('b-' + lastCue).classList.remove('cue');
      if (next) $('b-' + next).classList.add('cue');
      lastCue = next;
    }
  }

  // ---------- Schleife ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(T.clock.maxFrame, (now - last) / 1000); last = now;
    const b = g.st.balloon;
    if (ap) HB.abq.autopilot.control(ap, g);
    else {
      const burn = !!(ignition > 0 || keys[' '] || keys['arrowup'] || keys['w'] || pad.burn);
      const vent = !!(keys['arrowdown'] || keys['v'] || pad.vent);
      const active = g.phase === 'fly';
      const correction = trim && active && HB.abq.trim.control(trim, b.altitude, b.vy, g.phaseT, g.L.timeScale);
      g.ctl.burner = active && !vent && (burn || !!correction?.burner);
      g.ctl.vent = active && (vent || (!burn && !!correction?.vent));
      // Einzelne kurze Korrekturen der Höhenhilfe sollen weder rattern noch blitzen.
      g.trimming = !!correction && !burn && !vent && g.phaseT >= trim.pulseUntil;
    }
    ignition = Math.max(0, ignition - dt);
    S.frame(g, dt);
    for (const e of g.events) handle(e);
    g.events.length = 0;

    cues(g, b, dt);
    // Lehrmomente aus dem Flug
    if (g.phase === 'fly') {
      if (g.ctl.burner) { g.burnHeld = (g.burnHeld || 0) + dt; if (g.burnHeld > 1.5 && b.vy < 0.3 && !b.onGround) once('delay', 'Geduld! Die Luft in der Hülle muss erst warm werden. Ein Ballon reagiert immer mit Verspätung.', 5); }
      else g.burnHeld = 0;
      if (g.ctl.vent) once('vent', 'Ventil auf: Oben entweicht heiße Luft, der Ballon wird schwerer und sinkt.', 4);
      if (b.altitude > 175 && b.vx > 1) once('up', 'Hier oben dreht der Wind: Er trägt dich zurück nach Norden!', 5);
      if (told.up && b.altitude < 100 && b.vx < -1) once('down', 'Unten weht es wieder nach Süden. Höhe ist deine einzige Lenkung.', 5);
    }
    g.cheer = cheer = Math.max(0, cheer - dt);
    const planeNear = g.plane.wait > 0 ? 0 : Math.max(0, 1 - Math.abs(g.plane.x - b.x) / T.sound.plane.range);
    const flying = g.phase === 'fly';
    const fire = flying && g.ctl.burner && !g.trimming;
    const vent = flying && g.ctl.vent && !g.trimming;
    AU.loops(fire, vent, flying ? planeNear : 0);

    $('b-burn').setAttribute('aria-pressed', fire);
    $('b-vent').setAttribute('aria-pressed', vent);
    $('bags').textContent = 'Ballast ' + '•'.repeat(g.sandbags); $('b-bag').disabled = g.sandbags === 0;
    $('b-marker').disabled = !!g.marker || b.onGround;
    capT -= dt; if (capT <= 0) $('caption').style.opacity = 0;
    headT -= dt; if (headT <= 0) $('headline').style.opacity = 0;

    V.respond(g, dt);
    V.updateCamera(g, W, H, dt);
    V.draw(ctx, g, W, H, dt);
    HB.abq.hud.draw(ctx, g, W, H, V, aim, trim);
    requestAnimationFrame(loop);
  }
  // Start: sofort über file:// (dort laden keine ES-Module), sonst sobald game/modules.mjs die echten Module eingesetzt hat
  let started = false;
  HB.abq.start = function () { if (started) return; started = true; newGame(false); requestAnimationFrame(loop); };
  if (location.protocol === 'file:') HB.abq.start(); else setTimeout(HB.abq.start, T.clock.loadTimeout * 1000);
})(globalThis.HB = globalThis.HB || {});
