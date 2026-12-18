// Verdrahtung: Eingaben, Spielschleife, Ereignisse → Klang, Effekte, Sätze, Ergebnis.
(function (HB) {
  'use strict';
  const T = HB.abq.tune, S = HB.abq.sim, V = HB.abq.view, AU = HB.abq.audio, $ = (id) => document.getElementById(id);
  const E = T.feedback, A = T.art;
  const cv = $('cv'), ctx = cv.getContext('2d');
  HB.abq.paper.init(ctx);
  let scene, focused = true;
  let ignition = 0, assist = T.trim.enabled, trim, aim, aimTime, lastCue = '';
  document.documentElement.style.setProperty('--beat', T.cue.blink + 's');
  document.documentElement.style.setProperty('--hop', -T.cue.hop + 'px');
  document.documentElement.style.setProperty('--fade', E.fade + 's');
  let W = 0, H = 0, g, keys = {}, pad = { burn: false, vent: false }, ap = null, cheer = 0, headT = 0;

  function resize() {
    const dpr = Math.min(T.camera.pixelRatio, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize); resize();

  function newGame(auto) {
    AU.loops(false, false, 0);
    ignition = headT = cheer = 0; keys = {}; pad.burn = pad.vent = false;
    $('headline').style.opacity = 0;
    g = S.create(HB.abq.level, (Math.random() * 1e9) | 0);
    trim = assist && !auto ? HB.abq.trim.create() : null;
    aim = null; aimTime = 0;
    $('assist').hidden = !!auto;
    $('assist').setAttribute('aria-pressed', assist);
    scene ??= HB.abq.createScene(cv, HB.abq.level.scene);
    V.reset(); V.setScene(scene);
    ap = auto ? HB.abq.autopilot.create() : null;
    $('result').hidden = true; $('scout').hidden = false; $('pad').hidden = true; $('reset').hidden = true;
    $('caption').textContent = '';
    $('b-pibal').disabled = false;
  }

  function headline(text, color = A.ink) {
    const h = $('headline');
    h.textContent = text; h.style.color = color; h.style.opacity = 1;
    headT = E.stamp;
  }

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
    if (g.phase === 'done' && (k === ' ' || k === 'enter')) newGame(false);
  }
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
    if (!g) return;
    if (k === 'enter' && e.target.tagName === 'BUTTON') return;
    if (!e.repeat && !keys[k]) down(k);
    keys[k] = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('focus', () => { focused = true; });
  window.addEventListener('blur', () => { focused = false; keys = {}; pad.burn = pad.vent = false; AU.loops(false, false, 0); });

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
      case 'launch':
        $('scout').hidden = true; $('pad').hidden = false; $('reset').hidden = false;
        $('caption').textContent = 'Zuerst den Marker aufs Kreuz werfen.';
        break;
      case 'danger': AU.blip('danger'); break;
      case 'sandbag':
        AU.blip('sandbag'); V.burst(b.x, b.altitude, 'sand', E.dust);
        $('caption').textContent = 'Ballast abgeworfen. Sofort mehr Auftrieb.';
        break;
      case 'thud': AU.blip('thud'); V.burst(e.x, 0, 'sand', E.sand); break;
      case 'marker': AU.blip('marker'); break;
      case 'markerLanded':
        if (e.hit) {
          AU.blip('hit'); headline(e.dist <= E.bullseye ? 'Ins Schwarze!' : 'Treffer!', A.green);
          V.burst(g.marker.x, 1, 'confetti', E.goal); cheer = E.cheer;
        } else {
          AU.blip('miss'); headline(e.dist - L.target.r < E.nearMiss ? 'Haarscharf!' : 'Daneben!', A.red);
        }
        $('caption').textContent = 'Zum Schlüssel am Mast.';
        break;
      case 'key':
        AU.blip('key'); headline('Schlüssel!', A.green);
        V.burst(L.pole.x, L.pole.h, 'confetti', E.goal); cheer = E.cheer;
        $('caption').textContent = 'Auf der Startwiese landen.';
        break;
      case 'birds': AU.blip('birds'); V.burst(b.x, b.altitude + T.world.envelope / 2, 'feather', E.feathers); break;
      case 'touchdown':
        if (e.speed > E.bump) {
          AU.blip('bump'); V.bump(Math.min(1, e.speed / E.fullBump));
          V.burst(b.x, 0, 'sand', E.dust);
        }
        break;
      case 'finish': finish(e.reason); break;
    }
  }

  function finish(reason) {
    const b = g.st.balloon, r = g.result;
    $('pad').hidden = true;
    if (reason === 'strom') {
      AU.blip('zap'); V.burst(b.x, b.altitude + T.world.envelope / 2, 'spark', E.sparks);
      V.bump(1); headline('Kurzschluss!', A.red);
    } else if (reason === 'river') {
      AU.blip('splash'); V.burst(b.x, 0, 'splash', E.splash); headline('Platsch!', A.sky);
    } else if (reason === 'flugzeug') {
      AU.blip('crash'); V.bump(1); V.burst(b.x, b.altitude + T.world.envelope / 2, 'feather', E.sparks);
      headline('Luftpost!', A.red);
    } else if (r.home) {
      AU.blip('win'); headline(r.soft ? 'Butterweich!' : 'Zuhause!', A.green);
      cheer = E.victory; V.burst(b.x, 2, 'confetti', E.finale);
    } else if (reason === 'landed') {
      AU.blip('tumble'); headline(r.soft ? 'Falsche Wiese.' : 'Bodenprobe!', A.red);
    } else { AU.blip('miss'); headline('Zu weit!', A.red); }
  }

  function tip(r) {
    if (r.reason === 'strom') return 'Über die Leitung kommst du nur, wenn du schon vorher heizt.';
    if (r.reason === 'river' || r.reason === 'weg') return 'Nach dem Abwurf heizen. Erst weiter oben trägt dich der Wind zurück.';
    if (r.reason === 'flugzeug' || r.reason === 'berge') return 'Am Mast das Ventil öffnen. In der unteren Schicht drehst du wieder um.';
    if (!r.markerHit) return r.marker == null ? 'Sobald der Ring im Kreuz liegt, den Marker werfen.' :
      g.marker.x < g.L.target.x ? 'Der Wind trägt den Marker mit. Beim nächsten Mal früher werfen.' : 'Warte mit dem Wurf, bis der Ring näher an der Mitte liegt.';
    if (!r.key) return 'In der Höhe am Mast vorbeifahren, dann zum Schlüssel hinunter.';
    if (!r.home) return r.x < 0 ? 'Der Korb sinkt mit Verzögerung. Früher das Ventil öffnen.' : 'Erst näher an der Fahne zur Landung ansetzen.';
    if (!r.soft) return r.sandbagsLeft ?
      'Beim nächsten Anflug einen Sandsack abwerfen, sobald der Korb sinkt.' :
      'Heb dir einen Sandsack auf. Er bremst den Fall beim Landeanflug.';
    return trim ? 'Alle drei! Schaffst du es auch ohne Höhenhilfe?' : 'Alle drei! Mit jedem Meter näher an der Mitte steigt die Punktzahl.';
  }

  function showResult() {
    const r = g.result, el = $('result');
    const storage = 'abq.best.' + (trim ? 'assist' : 'manual');
    let best = 0;
    if (!ap) {
      try {
        best = Number(localStorage.getItem(storage)) || 0;
        if (r.points > best) localStorage.setItem(storage, String(r.points));
      } catch { /* Auch ohne lokalen Speicher spielbar. */ }
    }
    const metres = n => Math.abs(n).toFixed(1).replace('.', ',') + ' m';
    const row = (label, ok, note) => `<div class="row"><span><b class="${ok ? 'won' : ''}">${ok ? '★' : '☆'}</b> ${label}</span><span>${note}</span></div>`;
    const mode = ap ? 'Vorführung' : trim ? 'Höhenhilfe' : 'Handflug';
    const bestText = ap || best === 0 ? '' : r.points > best ? ' · Neuer Rekord' : ' · Rekord ' + best;
    el.innerHTML = `<div class="airmail"></div>
      <div class="postmark">ALBUQUERQUE · ${mode} · ${Math.round(r.time / g.L.timeScale)} s</div>
      <h2>${r.stars === 3 ? 'Box geschafft!' : r.stars + ' von 3 Zielen'}</h2>
      <div class="score">${r.points} Punkte${bestText}</div>
      ${row('Abwurf', r.markerHit, r.marker == null ? '–' : metres(r.marker) + ' vom Kreuz')}
      ${row('Schlüssel', r.key, r.key ? 'am Korb' : 'am Mast')}
      ${row('Landung', r.home, r.reason !== 'landed' ? '–' : r.home ? (r.soft ? 'sanft' : 'holprig') + ' · ' + metres(r.x) : metres(r.x) + ' vom Start')}
      <p>${tip(r)}</p>
      <div class="actions"><button id="b-again" class="light">Nochmal <kbd>R</kbd></button><button id="b-demo">Vorführung</button></div>`;
    el.hidden = false; $('reset').hidden = true; $('headline').style.opacity = 0;
    $('b-again').onclick = () => newGame(false);
    $('b-demo').onclick = () => newGame(true);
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
      if (next === 'marker' && !ap) AU.blip('lock');
      lastCue = next;
    }
  }

  // ---------- Schleife ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(T.clock.maxFrame, (now - last) / 1000); last = now;
    const b = g.st.balloon;
    if (ap) { HB.abq.autopilot.control(ap, g); g.trimming = true; }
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
    if (g.phase === 'done' && g.phaseT >= E.resultDelay && $('result').hidden) showResult();
    g.cheer = cheer = Math.max(0, cheer - dt);
    const planeNear = g.plane.wait > 0 ? 0 : Math.max(0, 1 - Math.abs(g.plane.x - b.x) / T.sound.plane.range);
    const flying = g.phase === 'fly';
    const fire = flying && g.ctl.burner && !g.trimming;
    const vent = flying && g.ctl.vent && !g.trimming;
    AU.loops(focused && fire, focused && vent, focused && flying ? planeNear : 0);

    $('b-burn').setAttribute('aria-pressed', fire);
    $('b-vent').setAttribute('aria-pressed', vent);
    const bags = 'Ballast ' + '•'.repeat(g.sandbags);
    if ($('bags').textContent !== bags) $('bags').textContent = bags;
    $('b-bag').disabled = g.sandbags === 0;
    $('b-marker').disabled = !!g.marker || b.onGround;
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
  if (location.protocol === 'file:' && !globalThis.HB_PACKAGE) HB.abq.start();
  else setTimeout(HB.abq.start, T.clock.loadTimeout * 1000);
})(globalThis.HB = globalThis.HB || {});
