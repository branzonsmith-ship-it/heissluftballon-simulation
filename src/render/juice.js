// Spielgefühl im Parcours: Absturz-Slapstick, Knapp-vorbei-Einblendung, Staub, Konfetti, Wackeln,
// Gefahren-Rand und die Anzeige oben rechts (Zeit, Versuch, Bestzeit).
// Rein visuell und bewusst schlicht gezeichnet: Stil austauschbar, Spiellogik liegt in src/courses/.
// Liest state, schreibt nie hinein. Eigener Zustand nur für Effekte.
(function (HB) {
  'use strict';
  const T = HB.render.theme;
  const ink = () => T.color('--ink', '#2b2118');
  const warm = () => T.color('--warm', '#b4482c');
  const cold = () => T.color('--cold', '#2f4f73');
  const paperC = () => T.color('--paper', '#efe5cf');
  const G = 9.81;

  function createJuice() {
    let seen = null;          // state-Objekt, für das die Effekte gelten (neues Objekt = Neustart)
    let clock = 0, crashT = -1, winT = -1, shake = 0, nearSeen = 0, wasGround = true;
    let bodies = [], popups = [], puffs = [];

    function reset(state) {
      seen = state; crashT = -1; winT = -1; shake = 0; nearSeen = 0; wasGround = true;
      bodies = []; popups = []; puffs = [];
    }

    function rand(a, b) { return a + Math.random() * (b - a); }

    /** Jeden Frame vor dem Zeichnen: erkennt Ereignisse und bewegt die Effekt-Teilchen (Welt-Einheiten: m, s). */
    function update(state, dt) {
      if (state !== seen) reset(state);
      clock += dt;
      const c = state.course, b = state.balloon, def = c.def;
      const ground = (x) => HB.courses.play.supportAt(def, x);

      if (c.crashed && crashT < 0 && c.crashKey === 'drift') {
        crashT = -2; // kein Slapstick: der Ballon ist heil, nur das Ziel ist weg
        popups.push({ text: 'Tschüss, Zielfeld!', x: b.x, y: b.altitude + 30, t: 0, big: true, color: warm() });
      }
      if (c.crashed && crashT === -1) {
        crashT = clock; shake = 1;
        const dir = Math.sign(b.vx) || 1;
        // Die Passagiere verlassen den Korb – unfreiwillig. Hüte fliegen getrennt.
        for (let i = 0; i < (state.params.passengers || 3); i++) {
          const vx = dir * rand(1, 6) + rand(-2, 2), vy = rand(3, 9);
          bodies.push({ kind: 'person', x: b.x + rand(-0.5, 0.5), y: b.altitude + 1, vx, vy, rot: 0, spin: rand(-8, 8) });
          bodies.push({ kind: 'hat', x: b.x, y: b.altitude + 2.6, vx: vx * 1.3 + rand(-2, 2), vy: vy + rand(1, 4), rot: 0, spin: rand(-15, 15) });
        }
        for (let i = 0; i < 10; i++) {
          bodies.push({ kind: 'patch', x: b.x + rand(-6, 6), y: b.altitude + rand(10, 22), vx: rand(-4, 4), vy: rand(0, 5), rot: 0, spin: rand(-6, 6), slow: true });
        }
        popups.push({ text: 'Rums!', x: b.x, y: b.altitude + 30, t: 0, big: true, color: warm() });
      }
      if (c.won && winT < 0) {
        winT = clock;
        for (let i = 0; i < 60; i++) {
          bodies.push({ kind: 'confetti', x: b.x + rand(-4, 4), y: b.altitude + rand(8, 20), vx: rand(-9, 9), vy: rand(4, 14), rot: 0, spin: rand(-12, 12), slow: true, hue: i % 3 });
        }
        popups.push({ text: c.medal ? c.medal + '!' : 'Gelandet!', x: b.x, y: b.altitude + 34, t: 0, big: true, color: warm() });
      }
      // Knapp vorbei: Einblendung und kleiner Ruck
      if (c.nearMisses.length > nearSeen) {
        nearSeen = c.nearMisses.length;
        shake = Math.max(shake, 0.35);
        popups.push({ text: `Knapp! −${HB.courses.play.NEAR_BONUS} s`, x: b.x, y: b.altitude + 28, t: 0, color: cold() });
      }
      // Aufsetzen: Staub
      if (b.onGround && !wasGround && !c.crashed) {
        for (let i = 0; i < 10; i++) puffs.push({ x: b.x + rand(-2, 2), y: ground(b.x) + 0.3, vx: rand(-4, 4), vy: rand(0.2, 1.5), t: 0, r: rand(1, 2) });
      }
      wasGround = b.onGround;

      for (const p of bodies) {
        p.vy -= G * (p.slow ? 0.25 : 1) * dt * 1.5;
        if (p.slow) { p.vx *= 1 - dt; p.vy = Math.max(p.vy, -4); }
        p.x += p.vx * dt * 1.5; p.y += p.vy * dt * 1.5; p.rot += p.spin * dt;
        const g = ground(p.x);
        if (p.y < g) { p.y = g; p.vy = Math.abs(p.vy) > 1.5 ? -p.vy * 0.35 : 0; p.vx *= 0.6; p.spin *= 0.5; }
      }
      for (const p of popups) p.t += dt;
      popups = popups.filter((p) => p.t < 2.2);
      for (const p of puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 2; }
      puffs = puffs.filter((p) => p.t < 1.6);
      shake *= Math.exp(-dt * 4);
    }

    /** Bildschirmwackeln in px (Flamme brummt leicht, Treffer rumst) */
    function offset(state) {
      const s = shake * 14 + (state.controls.burner && !state.course.crashed ? 0.7 : 0);
      return { x: (Math.random() - 0.5) * s, y: (Math.random() - 0.5) * s };
    }

    /** Absturz: Ballon kippt, sackt zusammen und fällt. Gibt Transformation um den Korb zurück oder null. */
    function crashPose(state) {
      if (crashT < 0) return null; // auch beim Vorbeitreiben (-2)
      const t = clock - crashT, b = state.balloon;
      const g = HB.courses.play.supportAt(state.course.def, b.x);
      const drop = Math.min(Math.max(0, b.altitude - g), 0.5 * G * t * t * 1.5);
      return { angle: (Math.sign(b.vx) || 1) * Math.min(1.35, t * 2.2), squash: Math.max(0.35, 1 - t * 0.7), drop };
    }

    function drawWorld(ctx, toX, toY, PX) {
      for (const p of puffs) {
        ctx.save(); ctx.globalAlpha = 0.5 * (1 - p.t / 1.6); ctx.strokeStyle = ink(); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(toX(p.x), toY(p.y), (p.r + p.t * 2) * PX * 0.6, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      for (const p of bodies) {
        ctx.save(); ctx.translate(toX(p.x), toY(p.y)); ctx.rotate(p.rot);
        ctx.strokeStyle = ink(); ctx.fillStyle = ink(); ctx.lineWidth = 1.6;
        if (p.kind === 'person') {
          // Strichmännchen, zur Sichtbarkeit doppelt so groß wie maßstäblich; die Arme rudern
          const s = PX * 0.9, flail = Math.sin(clock * 18 + p.spin) * 0.8;
          ctx.beginPath(); ctx.arc(0, -3.3 * s, 0.45 * s, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.moveTo(0, -2.8 * s); ctx.lineTo(0, -1.2 * s);
          ctx.moveTo(0, -1.2 * s); ctx.lineTo(-0.6 * s, 0); ctx.moveTo(0, -1.2 * s); ctx.lineTo(0.6 * s, 0);
          ctx.moveTo(0, -2.4 * s); ctx.lineTo(-1 * s, -2.4 * s - flail * s); ctx.moveTo(0, -2.4 * s); ctx.lineTo(1 * s, -2.4 * s + flail * s);
          ctx.stroke();
        } else if (p.kind === 'hat') {
          const s = PX * 0.9;
          ctx.fillRect(-0.35 * s, -0.9 * s, 0.7 * s, 0.8 * s); ctx.fillRect(-0.6 * s, -0.15 * s, 1.2 * s, 0.2 * s);
        } else if (p.kind === 'patch') {
          ctx.fillStyle = warm(); ctx.globalAlpha = 0.8; ctx.fillRect(-PX * 0.8, -PX * 0.5, PX * 1.6, PX);
        } else if (p.kind === 'confetti') {
          ctx.fillStyle = [warm(), cold(), ink()][p.hue]; ctx.fillRect(-3, -1.5, 6, 3);
        }
        ctx.restore();
      }
      for (const p of popups) {
        const a = Math.min(1, 3 * (1 - p.t / 2.2)), rise = p.t * 6;
        const pop = p.big ? 1 + 0.4 * Math.max(0, 1 - p.t * 4) : 1;
        ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
        ctx.font = `italic ${Math.round((p.big ? 34 : 22) * pop)}px ${T.color('--font', 'serif')}`;
        ctx.lineWidth = 4; ctx.strokeStyle = paperC(); ctx.strokeText(p.text, toX(p.x), toY(p.y + rise));
        ctx.fillStyle = p.color; ctx.fillText(p.text, toX(p.x), toY(p.y + rise));
        ctx.restore();
      }
    }

    /** Roter Rand, wenn ein Hindernis nah ist – Spannung, ohne dass man auf Zahlen schauen muss */
    function drawDanger(ctx, w, h, state) {
      const c = state.course;
      if (c.crashed || c.won || !(c.clearance < 8)) return;
      const k = Math.min(1, (8 - c.clearance) / 8);
      const pulse = 0.75 + 0.25 * Math.sin(clock * (6 + k * 10));
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
      g.addColorStop(0, 'rgba(180,72,44,0)');
      g.addColorStop(1, `rgba(180,72,44,${(0.45 * k * pulse).toFixed(3)})`);
      ctx.save(); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();
    }

    /** Anzeige oben rechts: Fahrtzeit, Versuch, Bestzeit, Medaillen-Schwellen */
    function drawHud(ctx, w, state) {
      const c = state.course, def = c.def, id = state.lesson.id;
      const clockStr = HB.courses.clock;
      const t = c.won ? c.finishTime : (c.crashed ? c.crashedAt : state.time);
      const st = HB.lessons.stats ? HB.lessons.stats(id) : { attempts: 0, best: null };
      const m = def.medals || [];
      const next = ['Gold', 'Silber', 'Bronze'].map((n, i) => [n, m[i]]).find(([, s]) => t <= s);
      const font = T.color('--font', 'serif');
      const x = w - 20;
      ctx.save(); ctx.textAlign = 'right'; ctx.fillStyle = ink();
      ctx.lineWidth = 4; ctx.strokeStyle = paperC();
      const line = (txt, y, size, color) => {
        ctx.font = `${size}px ${font}`; ctx.strokeText(txt, x, y); ctx.fillStyle = color || ink(); ctx.fillText(txt, x, y);
      };
      line(clockStr(t), 116, 34, next ? ink() : warm());
      line(next ? `${next[0]} unter ${clockStr(next[1])}` : 'keine Medaille mehr – aber landen zählt', 138, 15, next ? ink() : warm());
      line(`Versuch ${Math.max(1, st.attempts)}${st.best != null ? ` · Bestzeit ${clockStr(st.best)}${st.medal ? ' (' + st.medal + ')' : ''}` : ''}`, 158, 14);
      if (state.controls.timeScale > 1) line(`Zeitraffer ${state.controls.timeScale}×`, 176, 13);
      ctx.restore();
    }

    return { update, offset, crashPose, drawWorld, drawDanger, drawHud };
  }

  HB.render.createJuice = createJuice;
})(globalThis.HB = globalThis.HB || {});
