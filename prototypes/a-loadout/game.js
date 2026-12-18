// Prototyp A – verdrahtet alles: Spielschleife, Kamera, Eingabe, Absturz-Kamera, Ergebnis.
(function (A) {
  'use strict';
  const S = A.sim, R = A.render, $ = (id) => document.getElementById(id);
  const cv = $('game'), ctx = cv.getContext('2d');
  const fmt = (v, d = 0) => v.toFixed(d).replace('.', ',');

  const QUIPS = {
    'einen Baum': ['Der Baum hatte Vorfahrt.', 'Ein Nest weniger.', 'Eichhörnchen 1, Ballon 0.'],
    'ein Haus': ['Unangemeldeter Besuch.', 'Klingeln wäre höflicher gewesen.'],
    'ein Dach': ['Die Ziegel wurden gezählt.', 'Das Dach war zuerst da.'],
    'die Stromleitung': ['Bzzzt.', 'Das Dorf hat jetzt keinen Strom.', 'Hochspannung – im wörtlichen Sinn.'],
    'einen Strommast': ['Der Mast steht noch. Du nicht.'],
    'den Silo': ['Der Bauer winkt. Nicht freundlich.', 'Silo 1, Ballon 0.'],
    'den Fabrikschlot': ['Volle Ladung Rauch.', 'Der Schlot qualmt weiter. Du nicht.'],
    'die Kirche': ['Ein Stoßgebet zu spät.'],
    'den Kirchturm': ['Spitz war er. Sehr spitz.', 'Amen.', 'Die Glocken läuten – für dich.'],
    'die Brücke': ['Die Brücke war zu tief. Oder du zu hoch.', 'Der Zug hatte Vorfahrt.'],
    'den Hang': ['Der Berg ist nicht ausgewichen.', 'Bergfest – etwas zu wörtlich.'],
    water: ['Platsch.', 'Die Enten sind beeindruckt.', 'Badetag!'],
    hard: ['Die Fahrgäste küssen den Boden. Unfreiwillig.', 'Rums.', 'Der Korb ist jetzt flacher.'],
    overheat: ['Zu heiß gebadet.', 'Grillparty in 30 m Höhe.', 'Der Stoff hat aufgegeben.'],
    drift: ['Tschüss, Zielfeld.', 'Der Wind hatte andere Pläne.'],
  };
  let quipN = 0;
  const quip = (k) => { const l = QUIPS[k] || ['Autsch.']; return l[quipN++ % l.length]; };

  const game = {
    mode: 'hangar', run: null, rd: null, clock: 0, cam: { cx: 0, cy: 20, z: 5, ox: 0, oy: 0 }, shake: 0, slowmo: 1,
    parts: [], streaks: [], floaters: [], pred: null, predT: 0, endT: 0, input: { burner: false, vent: false }, levelIdx: 0, attempts: 0,
  };
  A.game = game;

  // ---------- Bildschirm ----------
  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = window.devicePixelRatio || 1; W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
  }
  window.addEventListener('resize', resize); resize();
  const panelW = () => (W < 760 ? 0 : Math.max(340, Math.min(500, W * 0.36)));

  // ---------- Ablauf ----------
  function start(idx) {
    A.sound.init();
    game.levelIdx = idx; const L = A.levels[idx];
    game.run = S.createRun(L, JSON.parse(JSON.stringify(A.hangar.H.lo)));
    game.rd = null; game.parts = []; game.floaters = []; game.shake = 0; game.slowmo = 1; game.endT = 0; game.pred = null;
    game.mode = 'fly'; game.attempts++;
    game.cam.cx = game.run.state.balloon.x + 20; game.cam.cy = 25; game.cam.z = zoomFlight();
    A.hangar.hide(); $('result').classList.remove('on');
    $('pad').classList.toggle('on', 'ontouchstart' in window);
    banner(`${idx + 1}. ${L.title}`, 2.5);
  }
  function toHangar() {
    game.mode = 'hangar'; A.sound.setBurner(false);
    $('result').classList.remove('on'); $('pad').classList.remove('on');
    A.hangar.show(game.levelIdx);
  }
  const zoomFlight = () => Math.max(3.2, (H - 40) / 125);

  let bannerT = 0;
  function banner(text, secs) { const b = $('banner'); b.textContent = text; b.classList.add('on'); bannerT = secs; }

  // ---------- Eingabe ----------
  const keys = {};
  window.addEventListener('keydown', (e) => {
    if (e.repeat && !['Space', 'ArrowUp', 'ArrowDown', 'KeyV'].includes(e.code)) return;
    keys[e.code] = true;
    if (game.mode === 'hangar') { if (e.code === 'Enter') start(A.hangar.H.levelIdx); return; }
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') e.preventDefault();
    if (e.code === 'KeyS') sand();
    if (e.code === 'KeyR') start(game.levelIdx);
    if (e.code === 'KeyH' || e.code === 'Escape') toHangar();
    if (e.code === 'KeyN' && game.mode === 'done' && game.levelIdx < A.levels.length - 1) { A.hangar.H.levelIdx = game.levelIdx + 1; toHangar(); }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  const hold = (id, key) => {
    const b = $(id);
    const on = (e) => { e.preventDefault(); A.sound.init(); keys[key] = true; };
    const off = (e) => { e.preventDefault(); keys[key] = false; };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
  };
  hold('bBurn', 'Space'); hold('bVent', 'KeyV');
  $('bSand').addEventListener('pointerdown', (e) => { e.preventDefault(); sand(); });
  $('go').addEventListener('click', () => start(A.hangar.H.levelIdx));

  function sand() {
    if (game.mode !== 'fly') return;
    if (S.dropSand(game.run)) { A.sound.fx.sand(); floater('−20 kg', game.run.state.balloon.x, game.run.state.balloon.altitude - 2, '#8a6d2f'); }
    else floater('kein Sand mehr', game.run.state.balloon.x, game.run.state.balloon.altitude - 2, '#c0392b');
  }

  // ---------- Effekte ----------
  function puff(x, y, n, col, spd, life, r) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = Math.random() * spd;
      game.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 + spd * 0.3, life: life * (0.6 + Math.random() * 0.6), max: life, r: r * (0.6 + Math.random()), color: col, g: col === '#3f8fd0' ? 9 : -0.5 });
    }
  }
  function floater(text, x, y, color) { game.floaters.push({ text, x, y, t: 0, color }); }

  function crashFx(run, res) {
    const b = run.state.balloon;
    game.shake = res.kind === 'landed' ? (res.key === 'soft' ? 0 : 6) : 18;
    game.slowmo = res.kind === 'landed' ? 1 : 0.3;
    if (res.kind === 'crash') A.sound.fx.crash();
    if (res.part === 'envelope' || res.key === 'overheat') A.sound.fx.tear();
    if (res.key === 'water') { A.sound.fx.splash(); puff(b.x, b.altitude, 50, '#3f8fd0', 9, 1.4, 0.35); }
    else puff(b.x, b.altitude, 25, '#b59a6a', 5, 1.2, 0.5);
    if (res.key === 'overheat') puff(b.x, b.altitude + 18 * run.scale, 40, '#ff7a1a', 6, 1.5, 0.7);
    if (res.kind === 'landed') { A.sound.fx.land(); if (res.key === 'soft') setTimeout(A.sound.fx.yay, 300); else A.sound.fx.bump(); }
  }

  // ---------- Schleife ----------
  let last = performance.now();
  function frame(now) {
    const realDt = Math.min(0.05, (now - last) / 1000); last = now;
    game.clock += realDt;
    if (bannerT > 0 && (bannerT -= realDt) <= 0) $('banner').classList.remove('on');
    if (game.mode !== 'hangar') { update(realDt); draw(); }
    requestAnimationFrame(frame);
  }

  function update(dt) {
    const run = game.run;
    game.input.burner = !!(keys.Space || keys.ArrowUp);
    game.input.vent = !!(keys.KeyV || keys.ArrowDown);
    if (game.mode === 'fly') {
      const evs = S.update(run, dt, game.input);
      A.sound.setBurner(run.burning);
      for (const e of evs) {
        if (e.type === 'nearmiss') { A.sound.fx.near(); floater('Knapp!', run.state.balloon.x + 3, run.state.balloon.altitude + 28 * run.scale, '#e2422f'); }
        if (e.type === 'touchdown') { A.sound.fx.bump(); puff(run.state.balloon.x, run.state.balloon.altitude, 10, '#b59a6a', 3, 0.8, 0.4); floater('nicht im Zielfeld', run.state.balloon.x, run.state.balloon.altitude + 4, '#555'); }
        if (e.type === 'bagland') { puff(e.x, e.y, 8, '#c9b07a', 3, 0.7, 0.3); A.sound.fx.bump(); }
      }
      if (run.burning) puff(run.state.balloon.x, run.state.balloon.altitude + 2.5, 1, '#ffcf5a', 1.5, 0.35, 0.18);
      if (run.lo.instruments.prognose && (game.predT -= dt) <= 0) { game.pred = S.predict(run, game.input, 30); game.predT = 0.12; }
      if (run.phase !== 'fly') {
        A.sound.setBurner(false);
        const res = run.result;
        if (res.kind !== 'fail') {
          res.envColor = R.envColor(run);
          if (res.speed) res.vy = -res.speed; // Physik setzt vy beim Aufsetzen auf 0
          game.rd = A.ragdoll.create(run, res);
          crashFx(run, res);
        }
        game.mode = 'end'; game.endT = 0;
      }
    } else if (game.mode === 'end' || game.mode === 'done') {
      game.endT += dt;
      game.slowmo = Math.min(1, game.slowmo + dt * 0.5);
      if (game.rd) {
        const before = game.rd.sticks.length;
        A.ragdoll.step(game.rd, dt * game.slowmo);
        if (game.rd.sticks.length < before) A.sound.fx.snap();
      }
      if (game.mode === 'end' && game.endT > (run.result.kind === 'fail' ? 0.8 : 2.2)) showResult();
    }
    // Partikel
    for (const p of game.parts) { p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    game.parts = game.parts.filter((p) => p.life > 0);
    for (const f of game.floaters) f.t += dt;
    game.floaters = game.floaters.filter((f) => f.t < 1.6);
    game.shake *= Math.pow(0.02, dt);
    // Windstriche im Sichtfeld halten
    const vw = (W - panelW()) / game.cam.z, vh = H / game.cam.z;
    while (game.streaks.length < 70) game.streaks.push({ x: game.cam.cx + (Math.random() - 0.3) * vw, y: game.cam.cy + (Math.random() - 0.5) * vh, life: 0 });
    for (const s of game.streaks) {
      const u = HB.physics.atmosphere.windAt(0, s.y, run.level.wind);
      s.x += u * dt * S.TIME_SCALE; s.life = Math.min(1, s.life + dt);
      if (Math.abs(s.x - game.cam.cx) > vw || Math.abs(s.y - game.cam.cy) > vh * 0.7 || s.y < S.groundAt(run.level, s.x) + 2) { s.x = game.cam.cx + (Math.random() - 0.4) * vw; s.y = game.cam.cy + (Math.random() - 0.5) * vh; s.life = 0; }
    }
    camera(dt);
  }

  function camera(dt) {
    const run = game.run, cam = game.cam, b = run.state.balloon;
    const viewW = W - panelW();
    let tx, ty, tz;
    if (game.rd) {
      const f = A.ragdoll.focus(game.rd);
      tx = f.x; ty = f.y + 4; tz = zoomFlight() * 3.2;
      cam.ox = viewW * 0.5; cam.oy = H * 0.55;
    } else {
      // Boden bleibt immer im Bild: je höher, desto weiter herausgezoomt
      const g = Math.min(S.groundAt(run.level, b.x), S.groundAt(run.level, b.x + 80));
      const span = b.altitude + 27 * run.scale + 14 - g;
      tz = Math.min(zoomFlight(), (H - 40) / span);
      tx = b.x + (viewW * 0.14) / tz; // Blick nach vorn
      const half = (H * 0.5) / tz;
      ty = g + half - 18 / tz;
      cam.ox = viewW * 0.5; cam.oy = H * 0.5;
    }
    const k = 1 - Math.pow(0.03, dt);
    cam.cx += (tx - cam.cx) * k; cam.cy += (ty - cam.cy) * k; cam.z += (tz - cam.z) * k;
  }

  function draw() {
    const run = game.run, cam = game.cam, pw = panelW(), viewW = W - pw;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, viewW, H); ctx.clip();
    if (game.shake > 0.1) ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    R.sky(ctx, viewW, H);
    R.backdrop(ctx, cam, viewW, H, run.level);
    R.world(ctx, cam, viewW, H, run, game);
    ctx.save(); R.apply(ctx, cam);
    R.windStreaks(ctx, game.streaks, run);
    if (game.pred && game.mode === 'fly' && run.lo.instruments.prognose) R.prediction(ctx, game.pred);
    for (const s of run.droppedBags) { ctx.fillStyle = '#c9b07a'; ctx.beginPath(); ctx.arc(s.x, s.y, 0.25, 0, 7); ctx.fill(); }
    if (game.rd) R.ragdoll(ctx, game.rd);
    else R.balloon(ctx, run.state.balloon.x, run.state.balloon.altitude, run.scale, run, game);
    R.particles(ctx, game.parts);
    ctx.restore();
    // schwebende Texte
    for (const f of game.floaters) {
      const [sx, sy] = R.toScreen(cam, f.x, f.y);
      ctx.globalAlpha = 1 - f.t / 1.6; ctx.fillStyle = f.color; ctx.font = A.cockpit.F(20, 900); ctx.textAlign = 'center';
      ctx.fillText(f.text, sx, sy - f.t * 40); ctx.globalAlpha = 1;
    }
    // Fortschritt oben
    const L = run.level, prog = Math.max(0, Math.min(1, run.state.balloon.x / L.goal.to));
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(viewW * 0.25, 14, viewW * 0.5, 6);
    ctx.fillStyle = '#f2d14b'; ctx.fillRect(viewW * 0.25 + viewW * 0.5 * (L.goal.from / L.goal.to), 14, viewW * 0.5 * (1 - L.goal.from / L.goal.to), 6);
    ctx.fillStyle = '#e0452b'; ctx.beginPath(); ctx.arc(viewW * 0.25 + viewW * 0.5 * prog, 17, 6, 0, 7); ctx.fill();
    if (game.mode === 'fly' && run.time < 6 && !run.leftGround) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.font = A.cockpit.F(18, 800); ctx.textAlign = 'center';
      ctx.fillText('Leertaste halten = Brenner · ↓ = Ventil · S = Sandsack', viewW / 2, H - 30);
    }
    ctx.restore();
    if (pw) A.cockpit.draw(ctx, viewW, 0, pw, H, run, game);
  }

  // ---------- Ergebnis ----------
  function showResult() {
    game.mode = 'done';
    const run = game.run, r = run.result, L = run.level;
    const card = $('result').querySelector('.card');
    let html = '';
    if (r.kind === 'landed') {
      const st = r.stars; A.hangar.award(L.id, st);
      const n = (st.landed ? 1 : 0) + (st.par ? 1 : 0) + (st.full ? 1 : 0);
      for (let i = 0; i < n; i++) setTimeout(A.sound.fx.star, 200 + i * 220);
      html += `<h2>${r.key === 'soft' ? 'Gelandet!' : 'Gelandet. Irgendwie.'}</h2><div class="quip">${r.reason} (${fmt(r.speed, 1)} m/s)</div>`;
      html += `<div class="bigstars">${['landed', 'par', 'full'].map((k) => `<span class="${st[k] ? '' : 'off'}">★</span>`).join('')}</div><ul>`;
      html += `<li>${st.landed ? '★' : '☆'} im Zielfeld gelandet</li>`;
      html += `<li>${st.par ? '★' : '☆'} Zeit ${fmt(run.time, 1)} s (Par ${L.par} s)</li>`;
      html += `<li>${st.full ? '★' : '☆'} mind. ${L.guestsForStar} Fahrgäste und butterweich (unter 1,6 m/s) – du hattest ${run.lo.guests}</li>`;
      if (run.nearMisses) html += `<li>Knapp vorbei: ${run.nearMisses}×</li>`;
      html += '</ul>';
    } else {
      html += `<h2>${r.kind === 'fail' ? 'Verfehlt' : 'Bruchlandung'}</h2><div class="quip">„${quip(r.key)}“</div><ul><li>${r.reason}</li>`;
      html += `<li>${hintFor(run)}</li></ul>`;
    }
    html += `<div><button class="main" id="again">Nochmal [R]</button><button id="hang">Hangar [H]</button>`;
    if (r.kind === 'landed' && game.levelIdx < A.levels.length - 1) html += `<button id="next">Nächstes [N]</button>`;
    html += '</div>';
    card.innerHTML = html;
    $('result').classList.add('on');
    $('again').onclick = () => start(game.levelIdx);
    $('hang').onclick = toHangar;
    if ($('next')) $('next').onclick = () => { A.hangar.H.levelIdx = game.levelIdx + 1; toHangar(); };
  }

  // Ein Tipp, der auf das passende Diagramm zeigt
  function hintFor(run) {
    const r = run.result, eq0 = S.equilibriumTemp(run.level, run.lo, 0);
    if (eq0 > 390) return 'Tipp: Im Hangar zeigte die Kurve schon – so schwer hebt die Hülle nicht ab. Größere Hülle oder weniger Last.';
    if (r.key === 'overheat') return 'Tipp: Das Thermometer stand am roten Rand. Größere Hülle = niedrigere Schwebetemperatur.';
    if (r.key === 'hard' || r.key === 'water') return 'Tipp: Vor dem Aufsetzen kurz heizen, bis „Steigen“ fast 0 zeigt. Die Wärme braucht Sekunden, bis sie wirkt.';
    if (r.key === 'drift') return 'Tipp: Fenster III zeigt, welche Höhe wie schnell wohin weht. Rechtzeitig sinken!';
    if (r.part === 'envelope') return 'Tipp: Fenster III zeigt Hindernisse voraus nach Höhe. Die Hülle ist oben breit!';
    return 'Tipp: Die Wärme wirkt verzögert – lies im Fenster I, wie weit du über oder unter „schweben“ bist.';
  }

  // Start im Hangar; #level=N springt direkt in einen Flug (für Tests/Screenshots)
  A.hangar.show(0);
  const m = location.hash.match(/level=(\d)/);
  if (m) { A.hangar.show(+m[1] - 1); start(+m[1] - 1); }
  requestAnimationFrame(frame);
})(globalThis.HBA = globalThis.HBA || {});
