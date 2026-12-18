// Prototyp A – der Hangar: Level wählen, Ballon packen, an der Tragkraft-Kurve sehen, ob er abhebt.
(function (A) {
  'use strict';
  const S = A.sim, $ = (id) => document.getElementById(id);
  const fmt = (v, d = 0) => v.toFixed(d).replace('.', ',');
  const KEY = 'hbA-save';

  const save = load();
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { stars: {}, loadouts: {} }; } catch (e) { return { stars: {}, loadouts: {} }; } }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* egal */ } }

  const H = { levelIdx: 0, lo: null };

  function loadoutFor(level) {
    const lo = Object.assign(S.defaultLoadout(), save.loadouts[level.id] || {});
    lo.instruments = Object.assign({}, S.defaultLoadout().instruments, (save.loadouts[level.id] || {}).instruments);
    return lo;
  }

  function starsHtml(st) {
    st = st || {};
    return ['landed', 'par', 'full'].map((k) => `<span class="${st[k] ? '' : 'off'}">★</span>`).join('');
  }

  function renderLevels() {
    const box = $('levels');
    box.querySelectorAll('.lvl').forEach((n) => n.remove());
    A.levels.forEach((L, i) => {
      const b = document.createElement('button');
      b.className = 'lvl' + (i === H.levelIdx ? ' sel' : '');
      b.innerHTML = `<b>${i + 1}. ${L.title}</b><small>${fmt(L.groundTemp - 273.15)} °C · Par ${L.par} s</small><div class="stars">${starsHtml(save.stars[L.id])}</div>`;
      b.onclick = () => select(i);
      box.appendChild(b);
    });
    const legend = document.createElement('small');
    legend.className = 'lvl'; legend.style.cursor = 'default'; legend.style.background = 'none';
    legend.innerHTML = '★ gelandet<br>★ unter Par-Zeit<br>★ volle Gondel, butterweich';
    box.appendChild(legend);
  }

  function seg(label, options, value, onPick) {
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = `<label>${label}</label>`;
    const s = document.createElement('div'); s.className = 'seg';
    for (const [k, title, note] of options) {
      const b = document.createElement('button');
      b.className = k === value ? 'sel' : '';
      b.innerHTML = `${title}<small>${note}</small>`;
      b.onclick = () => { onPick(k); refresh(); };
      s.appendChild(b);
    }
    row.appendChild(s); return row;
  }
  function stepper(label, text, onMinus, onPlus) {
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = `<label>${label}</label>`;
    const s = document.createElement('div'); s.className = 'step';
    const m = document.createElement('button'); m.textContent = '−'; m.onclick = () => { onMinus(); refresh(); };
    const p = document.createElement('button'); p.textContent = '+'; p.onclick = () => { onPlus(); refresh(); };
    const t = document.createElement('span'); t.innerHTML = text;
    s.append(m, t, p); row.appendChild(s); return row;
  }

  function renderLoadout() {
    const lo = H.lo, box = $('loadout');
    box.innerHTML = '<h1>Ausrüstung</h1>';
    box.appendChild(seg('Hülle', Object.entries(S.ENVELOPES).map(([k, e]) => [k, `${e.label} ${e.volume} m³`, `${e.mass} kg · ${e.note}`]), lo.envelope, (k) => { lo.envelope = k; }));
    box.appendChild(seg('Brenner', Object.entries(S.BURNERS).map(([k, b]) => [k, `${b.label} ${fmt(b.power / 1e6, 1)} MW`, `${b.mass} kg · ${b.note}`]), lo.burner, (k) => { lo.burner = k; }));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    box.appendChild(stepper('Gasflaschen', `${lo.bottles} × (${S.BOTTLE_GAS} kg Gas + ${S.BOTTLE_TARE} kg Stahl)`, () => { lo.bottles = clamp(lo.bottles - 1, 1, 5); }, () => { lo.bottles = clamp(lo.bottles + 1, 1, 5); }));
    box.appendChild(stepper('Sandsäcke (abwerfbar)', `${lo.sand} × ${S.SAND_KG} kg`, () => { lo.sand = clamp(lo.sand - 1, 0, 6); }, () => { lo.sand = clamp(lo.sand + 1, 0, 6); }));
    box.appendChild(stepper('Fahrgäste (+ du)', `${lo.guests} × 80 kg`, () => { lo.guests = clamp(lo.guests - 1, 0, 4); }, () => { lo.guests = clamp(lo.guests + 1, 0, 4); }));
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = '<label>Instrumente (Thermometer ist immer dabei)</label>';
    const s = document.createElement('div'); s.className = 'seg';
    for (const [k, ins] of Object.entries(S.INSTRUMENTS)) {
      const b = document.createElement('button'); b.className = 'tog' + (lo.instruments[k] ? ' sel' : '');
      b.innerHTML = `${lo.instruments[k] ? '✓ ' : ''}${ins.label}<small>${ins.mass} kg · ${ins.note}</small>`;
      b.onclick = () => { lo.instruments[k] = !lo.instruments[k]; refresh(); };
      s.appendChild(b);
    }
    row.appendChild(s); box.appendChild(row);
  }

  function renderBrief() {
    const L = A.levels[H.levelIdx], lo = H.lo;
    $('lvlTitle').textContent = `${H.levelIdx + 1}. ${L.title}`;
    const winds = L.wind.map((w) => `${w.from}${w.to == null ? '+' : '–' + w.to} m: ${w.speed > 0 ? '→' : '←'} ${fmt(Math.abs(w.speed), 1)} m/s`).join(' · ');
    $('lvlHint').innerHTML = `${L.hint}<br><small style="color:#aab3bf">Boden ${fmt(L.groundTemp - 273.15)} °C · Wind ${winds}</small>`;
    const eq = S.equilibriumTemp(L, lo, 0);
    const ok = eq < 393.15 - 3;
    const mass = S.totalMass(lo);
    const v = $('verdict');
    if (!ok) { v.style.color = '#ff8a7a'; v.textContent = `Zu schwer: ${fmt(mass)} kg. Selbst bei 120 °C hebt diese Hülle das nicht.`; }
    else if (eq > 393.15 - 18) { v.style.color = '#ffd27a'; v.textContent = `Knapp: schwebt erst bei ${fmt(eq - 273.15)} °C – wenig Luft bis 120 °C.`; }
    else { v.style.color = '#9be3a8'; v.textContent = `Gesamt ${fmt(mass)} kg · schwebt ab ${fmt(eq - 273.15)} °C.`; }
    $('go').disabled = false; // auch zu schwer darf man probieren – Scheitern ist lustig
    chart(L, lo);
  }

  // Tragkraft-Kurve: wie viel kg trägt die Hülle bei welcher Innentemperatur? Linie = was dranhängt.
  function chart(L, lo) {
    const cv = $('chart'), dpr = window.devicePixelRatio || 1;
    const W = cv.clientWidth, Hh = cv.clientHeight;
    cv.width = W * dpr; cv.height = Hh * dpr;
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, Hh);
    const t0 = L.groundTemp - 273.15, t1 = 130;
    const mass = S.totalMass(lo), maxLift = S.liftAt(L, lo, 273.15 + t1);
    const ymax = Math.ceil(Math.max(mass * 1.15, maxLift * 1.05) / 200) * 200;
    const px = 64, py = 34, pw = W - px - 20, ph = Hh - py - 46;
    const X = (t) => px + ((t - t0) / (t1 - t0)) * pw, Y = (kg) => py + ph - (kg / ymax) * ph;
    const F = A.cockpit.F;
    ctx.fillStyle = '#222'; ctx.font = F(14, 800); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('Was die Hülle tragen kann – je nach Wärme innen', px, 8);
    // Gitter
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 1; ctx.font = F(11, 500); ctx.fillStyle = '#888';
    for (let kg = 0; kg <= ymax; kg += 200) { ctx.beginPath(); ctx.moveTo(px, Y(kg)); ctx.lineTo(px + pw, Y(kg)); ctx.stroke(); ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(`${kg} kg`, px - 6, Y(kg)); }
    for (let t = Math.ceil(t0 / 20) * 20; t <= t1; t += 20) { ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(`${t} °C`, X(t), py + ph + 6); }
    ctx.fillText('Temperatur innen', px + pw / 2, py + ph + 22);
    // verbotene Zone
    ctx.fillStyle = 'rgba(226,66,47,0.15)'; ctx.fillRect(X(120), py, X(130) - X(120), ph);
    ctx.fillStyle = '#c0392b'; ctx.textAlign = 'center'; ctx.fillText('Stoff', X(125), py + 4); ctx.fillText('reißt', X(125), py + 18);
    // Kurve am Boden und in 100 m Höhe (dünnere Luft)
    const curve = (alt, col, dash) => {
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash(dash || []); ctx.beginPath();
      for (let t = t0; t <= t1; t += 1) {
        const Atm = HB.physics.atmosphere, p = Atm.pressure(L.groundTemp, alt), tout = Atm.outsideTemp(L.groundTemp, alt);
        const kg = (Atm.density(p, tout) - Atm.density(p, t + 273.15)) * S.ENVELOPES[lo.envelope].volume;
        t === t0 ? ctx.moveTo(X(t), Y(Math.max(0, kg))) : ctx.lineTo(X(t), Y(Math.max(0, kg)));
      }
      ctx.stroke(); ctx.setLineDash([]);
    };
    // Vergleich: die anderen Hüllengrößen als graue Kurven
    for (const k of Object.keys(S.ENVELOPES)) {
      if (k === lo.envelope) continue;
      const other = Object.assign({}, lo, { envelope: k });
      ctx.strokeStyle = '#c8cdd4'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath();
      for (let t = t0; t <= t1; t += 2) { const kg = Math.max(0, S.liftAt(L, other, t + 273.15)); t === t0 ? ctx.moveTo(X(t), Y(kg)) : ctx.lineTo(X(t), Y(kg)); }
      ctx.stroke(); ctx.setLineDash([]);
      const kgEnd = S.liftAt(L, other, 273.15 + 118);
      if (kgEnd < ymax) { ctx.fillStyle = '#9aa1aa'; ctx.font = F(11, 700); ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(`Hülle ${S.ENVELOPES[k].label}`, X(118), Y(kgEnd) - 3); }
    }
    curve(0, '#2c6fbf');
    ctx.fillStyle = '#2c6fbf'; ctx.font = F(12, 800); ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText(`deine Hülle (${S.ENVELOPES[lo.envelope].label})`, X(118), Y(S.liftAt(L, lo, 273.15 + 118)) + 6);
    // Masse gestapelt als Band
    const parts = S.massParts(lo, lo.bottles * S.BOTTLE_GAS, lo.sand);
    const stack = [['Hülle', parts.envelope, '#d0563a'], ['Brenner + Gas', parts.burner + parts.fuel, '#888'], ['Instrumente', parts.instruments, '#5b8'], ['Sand', parts.sand, '#c9b07a'], ['Menschen', parts.people, '#e3a21a']];
    let acc = 0;
    for (const [name, kg, col] of stack) {
      if (kg <= 0) continue;
      ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.fillRect(px + pw + 4, Y(acc + kg), 12, Y(acc) - Y(acc + kg)); ctx.globalAlpha = 1;
      acc += kg;
    }
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(px, Y(mass)); ctx.lineTo(px + pw, Y(mass)); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.font = F(13, 800); ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText(`dein Ballon wiegt ${fmt(mass)} kg`, px + 6, Y(mass) - 4);
    // Schnittpunkt
    const eq = S.equilibriumTemp(L, lo, 0) - 273.15;
    if (eq < t1) {
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(X(eq), Y(mass), 7, 0, 7); ctx.fill();
      ctx.strokeStyle = '#111'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(eq), Y(mass)); ctx.lineTo(X(eq), py + ph); ctx.stroke(); ctx.setLineDash([]);
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = F(12, 800); ctx.fillText(`hebt ab ${fmt(eq)} °C`, X(eq), Y(mass) + 10);
    }
  }

  function refresh() {
    save.loadouts[A.levels[H.levelIdx].id] = H.lo; persist();
    renderLoadout(); renderBrief();
  }
  function select(i) { H.levelIdx = i; H.lo = loadoutFor(A.levels[i]); renderLevels(); refresh(); }

  function show(i) {
    $('hangar').classList.add('on');
    select(i == null ? H.levelIdx : i);
  }
  function hide() { $('hangar').classList.remove('on'); }
  function award(levelId, st) {
    const cur = save.stars[levelId] || {};
    save.stars[levelId] = { landed: cur.landed || st.landed, par: cur.par || st.par, full: cur.full || st.full };
    persist();
  }

  window.addEventListener('resize', () => { if ($('hangar').classList.contains('on')) renderBrief(); });
  A.hangar = { H, show, hide, award, save };
})(globalThis.HBA = globalThis.HBA || {});
