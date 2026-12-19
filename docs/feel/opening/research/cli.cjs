#!/usr/bin/env node
// Versuche von der Kommandozeile. Im Projektstamm:  node docs/feel/opening/research/cli.cjs <versuch> [--n 400] [--seed 1] [--type hop]
// Versuche: dynamics · recovery · skim · puzzles · select · report · box · counterfactual · all · help
// Ergebnisse landen als JSON in results/. Gleiche Argumente ergeben gleiche Dateien (Seeds, kein Zufall von außen).
'use strict';
const fs = require('fs'), path = require('path');
const S = require('./lib/sim.cjs'), B = require('./lib/bounds.cjs'), P = require('./lib/pilot.cjs'), Q = require('./lib/search.cjs'), Z = require('./lib/puzzles.cjs'), CF = require('./lib/counterfactual.cjs');
const { K, C } = S;
const OUT = path.join(__dirname, 'results');
const args = process.argv.slice(2), cmd = args[0] || 'help';
const flag = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args[i + 1]; };
const save = (name, data) => { fs.mkdirSync(path.dirname(path.join(OUT, name)), { recursive: true }); fs.writeFileSync(path.join(OUT, name), JSON.stringify(data, null, 1) + '\n'); console.log('→ results/' + name); };
const f = (v, n = 2) => +v.toFixed(n);

function dynamics() {
  const sc = S.scenario({ horizon: 420, start: { agl: 200 } }), m = sc.mass + sc.ballast.count * sc.ballast.kg, out = {};
  out.equilibriumC = [500, 545, 600].map((mass) => ({ mass, byAltitude: [0, 100, 300, 1000, 2000].map((h) => ({ h, tempC: f(S.equilibriumTemp(sc, h, mass) - 273.15) })) }));
  const a = S.air(sc.groundTemp, 200), T = S.equilibriumTemp(sc, 200, m), rhoIn = a.p / (C.R_AIR * T), V = sc.volume, area = S.areaOf(V);
  const heat = C.BURNER_POWER / (rhoIn * V * C.CP_AIR), cool = C.ENVELOPE_LOSS * (T - a.tOut), liftPerK = rhoIn * V / T, inertia = m + rhoIn * V + C.ADDED_MASS * a.rhoOut * V;
  out.scales = { hoverTempC: f(T - 273.15), heatRateKps: f(heat, 3), coolRateKps: f(cool, 4), ventRateKps: f((C.ENVELOPE_LOSS + C.VENT_LOSS) * (T - a.tOut), 3), hoverDuty: f(cool / heat, 4),
    liftKgPerK: f(liftPerK), inertiaKg: f(inertia, 0), payloadKg: m, inertiaRatio: f(inertia / m), jerkBurn: f(heat * liftPerK * C.G / inertia, 4), jerkCoast: f(-cool * liftPerK * C.G / inertia, 5),
    jerkVent: f(-(C.ENVELOPE_LOSS + C.VENT_LOSS) * (T - a.tOut) * liftPerK * C.G / inertia, 4), coolingTimeConstant: f(1 / C.ENVELOPE_LOSS, 0),
    maxLiftKgAtGround: f((S.air(sc.groundTemp, 0).rhoOut - S.air(sc.groundTemp, 0).p / (C.R_AIR * C.MAX_INNER_TEMP)) * V, 0) };
  out.terminal = [5, 10, 20, 40, 80].map((kg) => ({ excessKg: kg, vTerminal: f(Math.sqrt(kg * C.G / (0.5 * a.rhoOut * C.CD_VERTICAL * area))), tau: f(inertia / (2 * Math.sqrt(kg * C.G * 0.5 * a.rhoOut * C.CD_VERTICAL * area)), 1) }));
  const trace = (plan, o = {}) => S.fly(S.scenario({ horizon: 420, start: { agl: 200 }, ...o }), plan, { judge: false, record: 6 }).rec;
  const firstT = (r, test) => { for (let i = 0; i < r.t.length; i++) if (test(i)) return r.t[i]; return null; };
  out.burnPulse = [0.5, 1, 2, 3, 4, 6, 8, 12].map((d) => {
    const r = trace({ burns: [[0, d]] }), h0 = r.h[0]; let apex = 0, tApex = 0, vMax = 0, tV = 0;
    r.h.forEach((h, i) => { if (h - h0 > apex) { apex = h - h0; tApex = r.t[i]; } if (r.vy[i] > vMax) { vMax = r.vy[i]; tV = r.t[i]; } });
    const stop = r.t.findIndex((t) => t >= d);
    return { burn: d, tempRiseK: f(r.T[stop] - r.T[0]), tPlus1m: firstT(r, (i) => r.h[i] >= h0 + 1), riseAtBurnEnd: f(r.h[stop] - h0), vyAtBurnEnd: f(r.vy[stop]), vMax: f(vMax), tVMax: tV, apexGain: f(apex, 1), gainAfterBurnEnd: f(apex - (r.h[stop] - h0), 1), tApex, tBackAtStart: firstT(r, (i) => r.t[i] > tApex && r.h[i] <= h0) };
  });
  const idle = trace({});
  out.idle = { note: 'Schweben in 200 m, dann keine Eingabe', lose1m: firstT(idle, (i) => idle.h[i] <= 199), lose10m: firstT(idle, (i) => idle.h[i] <= 190), lose50m: firstT(idle, (i) => idle.h[i] <= 150), ground: firstT(idle, (i) => idle.h[i] <= 0), vyAt: [30, 60, 90, 120].map((t) => ({ t, vy: f(idle.vy[t * 10]) })) };
  out.ventPulse = [1, 2, 4, 8].map((d) => { const r = trace({ vents: [[0, d]] }); return { vent: d, tempDropK: f(r.T[0] - r.T[d * 10]), tMinus1m: firstT(r, (i) => r.h[i] <= 199), vyAt20s: f(r.vy[200]), lossAt30s: f(200 - r.h[300], 1), ground: firstT(r, (i) => r.h[i] <= 0) }; });
  out.ballastDrop = [15, 45].map((kg) => { const r = trace({ drops: [0] }, { ballast: { count: 1, kg }, mass: m - kg }); let apex = 0; r.h.forEach((h) => { apex = Math.max(apex, h - 200); }); return { kg, vyAt5s: f(r.vy[50]), vyAt20s: f(r.vy[200]), apexGain: f(apex, 1), equalsKelvin: f(kg / liftPerK) }; });
  const pert = (o) => { const r0 = trace({ burns: [[20, 5], [120, 4]] }), r1 = trace({ burns: [[20, 5], [120, 4]] }, o); return [60, 120, 240].map((t) => ({ t, dh: f(r1.h[t * 10] - r0.h[t * 10], 3) })); };
  out.sensitivity = { vyPlus0_1: pert({ start: { agl: 200, vy: 0.1 } }), hPlus1: pert({ start: { agl: 201 } }), tempPlus0_1K: pert({ start: { agl: 200, dT: 0.1 } }) };
  out.numerics = [1 / 15, 1 / 30, 1 / 60, 1 / 120, 1 / 600].map((dt) => { K.dt = dt; const r = S.fly(S.scenario({ horizon: 300, start: { agl: 200 } }), { burns: [[10, 6]], vents: [[150, 5]] }, { judge: false }); K.dt = 1 / 60; return { dt: f(dt, 5), maxH: f(r.maxH, 4), touchT: r.touch && f(r.touch.t, 3), touchSpeed: r.touch && f(r.touch.speed, 4) }; });
  const tab = P.tables(sc, m);
  out.anticipation = { note: 'loss: Höhenverlust (m) und Dauer (s) trotz sofortigem Dauerbrenner; gain: Höhengewinn (m) nach Brennerschluss', dT: [-10, -5, 0, 5, 10],
    loss: [-0.5, -1, -2, -3, -4, -5, -6].map((vy) => ({ vy, m: [-10, -5, 0, 5, 10].map((d) => f(tab.loss(vy, d), 1)), s: [-10, -5, 0, 5, 10].map((d) => f(tab.lossTime(vy, d), 0)) })),
    gain: [0.5, 1, 2, 3, 4].map((vy) => ({ vy, m: [-10, -5, 0, 5, 10].map((d) => f(tab.gain(vy, d), 1)) })) };
  save('dynamics.json', out);
  console.log(JSON.stringify(out.scales)); console.table(out.burnPulse);
}

function recovery() {
  const sc = S.scenario({}), rows = [];
  const edge = (vy, dT, bags, want) => { let lo = 0, hi = 400; for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2, s = S.initial(S.scenario({ start: { agl: mid, vy, dT } })); const v = B.canAvoidGround(sc, s, bags, 120).verdict; if (want === 'possible' ? v === 'possible' : v !== 'impossible') hi = mid; else lo = mid; } return hi; };
  for (const vy of [-1, -2, -3, -4, -5, -6]) for (const dT of [-10, -5, 0]) {
    const p3 = edge(vy, dT, 3, 'possible'), i3 = edge(vy, dT, 3, 'impossible'), p0 = edge(vy, dT, 0, 'possible');
    rows.push({ vy, dT, minAglRecoverable: f(p3, 1), provenImpossibleBelow: f(i3, 1), unknownGap: f(p3 - i3, 2), minAglWithoutBallast: f(p0, 1), ballastWorthM: f(p0 - p3, 1) });
  }
  const coast = S.run(S.scenario({ horizon: 200, start: { agl: 60 } }), new Uint8Array(0), { judge: false, record: 6 }), q = S.scenario({ horizon: 200, start: { agl: 60 } });
  const ponr = { note: 'Schweben in 60 m, keine Eingabe: wann ist der Boden nicht mehr zu vermeiden?', withBallast: B.pointOfNoReturn(q, coast.rec), touchdown: coast.touch };
  coast.rec.ballast = coast.rec.ballast.map(() => 0); ponr.burnerOnly = B.pointOfNoReturn(q, coast.rec);
  // Stichprobe: Wie oft bleibt die Antwort offen?
  const r = S.rng(11), tally = { possible: 0, impossible: 0, unknown: 0 };
  for (let i = 0; i < 2000; i++) { const s = S.initial(S.scenario({ start: { agl: 2 + 250 * r(), vy: -6 * r(), dT: -12 + 16 * r() } })); tally[B.canAvoidGround(sc, s, 3, 120).verdict]++; }
  save('recovery.json', { rows, pointOfNoReturn: ponr, verdictTally: tally });
  console.table(rows); console.log(JSON.stringify(ponr), JSON.stringify(tally));
}

function skim() {
  const hills = []; for (let x = -200; x <= 3200; x += 50) hills.push([x, 12 + 12 * Math.sin(x / 400 * 2 * Math.PI) * (x > 100 ? 1 : 0)]);
  const rows = [], targets = [1, 2, 3, 5, 8, 12, 18, 26, 40], seeds = 12;
  for (const [land, o] of [['flat', {}], ['hills', { terrain: hills, wind: Z.one(4) }]]) for (const who of ['ideal', 'expert', 'regular', 'novice']) for (const ts of K.scales) {
    let found = null;
    for (const target of targets) {
      const sc = S.scenario({ horizon: 300, timeScale: ts, start: { agl: 40, vy: -1 }, goal: { noTouch: true, survive: true }, ...o });
      let ok = 0, mean = 0, pulses = 0, min = Infinity, burn = 0;
      for (let seed = 1; seed <= seeds; seed++) { const r = S.run(sc, P.pilot(sc, () => ({ target }), K.players[who], seed)); ok += r.ok; mean += r.meanAgl / seeds; pulses += S.maskToPlan(r.mask).burns.length / seeds; min = Math.min(min, r.minAgl); burn += r.burnSec / seeds; }
      if (ok === seeds) { found = { target, meanAgl: f(mean, 1), minAgl: f(min, 1), pulsesPerRealMinute: f(pulses / (300 / ts / 60), 1), burnSec: f(burn, 1) }; break; }
    }
    rows.push({ land, player: who, timeScale: ts, ...(found || { target: null }) });
    if (who === 'ideal') break; // der ideale Pilot hängt nicht am Zeitraffer
  }
  save('skim.json', { note: 'kleinste Zielhöhe, bei der 12 von 12 Flügen über 300 Modellsekunden den Boden nie berühren', rows });
  console.table(rows);
}

function puzzles() {
  const type = flag('type', 'hop'), n = +flag('n', 200), seed0 = +flag('seed', 1), rows = [], t0 = Date.now();
  for (let i = 0; i < n; i++) { const pz = Z.generate(type, seed0 + i), m = Z.evaluate(pz, seed0 + i); rows.push({ id: pz.id, seed: seed0 + i, ...m }); }
  save('raw/' + type + '.json', { type, n, seed0, seconds: f((Date.now() - t0) / 1000, 1), rows });
}
function select() {
  const picked = [], summary = [];
  for (const type of Object.keys(Z.GENERATORS)) {
    const file = path.join(OUT, 'raw', type + '.json'); if (!fs.existsSync(file)) continue;
    const { rows, n } = JSON.parse(fs.readFileSync(file, 'utf8')), solv = rows.filter((r) => r.solvable);
    for (const r of solv) r.quality = Z.quality(r); // Auswahlmaß immer nach aktueller Formel
    const med = (k) => { const v = solv.map(k).filter((x) => x != null).sort((a, b) => a - b); return v.length ? f(v[v.length >> 1], 3) : null; };
    summary.push({ type, generated: n, solvable: solv.length, provenImpossible: rows.filter((r) => r.proof === 'proven-impossible').length, notFound: rows.filter((r) => r.proof === 'not-found').length,
      idleWins: solv.filter((r) => r.idle).length, masherOver10pct: solv.filter((r) => r.masher > 0.1).length, multiIsland: solv.filter((r) => r.islands > 1).length,
      medianArea: med((r) => r.area), medianTolerance: med((r) => r.tolerance), medianP200x1: med((r) => r.p200[1]), medianP200x3: med((r) => r.p200[3]), medianP200x8_5: med((r) => r.p200[8.5]), goodCandidates: solv.filter((r) => r.quality > 0.5).length });
    for (const r of solv.sort((a, b) => b.quality - a.quality).slice(0, +flag('top', 5))) { const pz = Z.generate(type, r.seed); picked.push({ ...r, recovery: Z.recovery(pz, r), scenario: pz.sc, axes: pz.axes }); }
  }
  save('puzzles.json', { summary, picked });
  console.table(summary); console.table(picked.map((p) => ({ id: p.id, area: f(p.area, 3), islands: p.islands, tol: p.tolerance && f(p.tolerance, 1), p1: p.p200[1], p3: p.p200[3], p8: p.p200[8.5], masher: p.masher, reg: p.human.regular, rec: p.recovery, q: p.quality })));
}

function box() {
  const n = +flag('n', 12), rows = [];
  for (let i = 0; i < n; i++) {
    const pz = Z.boxPuzzle(S.rng(500 + i)), e = Z.evaluateBox(pz, 'ideal'), row = { id: 'box-' + (500 + i), z1: pz.z1, z2: pz.z2, far: pz.far, field: pz.sc.goal.land.x1, solutions: e.count + '/' + e.of };
    if (e.solvable) {
      const best = e.sols.sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0]; row.bestTime = f(best.t, 0); row.burnSec = f(best.burn, 1);
      for (const [who, ts] of [['expert', 3], ['regular', 3], ['regular', 8.5]]) { let ok = 0; const sc = S.scenario({ ...pz.sc, timeScale: ts }); for (let s = 1; s <= 8; s++) ok += S.run(sc, P.pilot(sc, Z.boxSchedule(best.p), K.players[who], s)).ok; row[who + '@' + ts] = ok / 8; }
      row.plan = best.p;
    }
    rows.push(row);
  }
  save('box.json', { note: 'Die Box: hinaus in der unteren Schicht, zurück in der oberen, landen am Start. Reglerpilot, 56 Fahrpläne je Aufgabe.', rows });
  console.table(rows.map(({ plan, ...r }) => r));
}

function counterfactual() {
  const out = [];
  // 1 · Sprung über den Rücken, Heizstoß zu spät
  const pz = Z.generate('hop', +flag('seed', 12)), m = Z.evaluate(pz, 1), sc = S.scenario(pz.sc);
  const e0 = 3 * (m.tolerance || 1) + 1;
  if (m.best) for (const [dt0, dd, label] of [[e0, 0, 'Heizstoß zu spät'], [-e0, 0, 'Heizstoß zu früh'], [0, -1.5, 'Heizstoß zu kurz'], [0, 1.5, 'Heizstoß zu lang']]) {
    const flown = [Math.max(0, m.best[0] + dt0), Math.max(0.3, m.best[1] + dd)], bad = S.fly(sc, { burns: [flown] });
    if (!bad.ok) { const e = CF.explain(sc, bad.mask); out.push({ case: pz.id + ' · ' + label, optimum: m.best, flown, failed: bad.reason, ...strip(e) }); }
  }
  // 2 · Tiefflug eines Anfängers bei Zeitraffer 8,5, bis er aufsetzt
  const sk = S.scenario({ horizon: 300, timeScale: 8.5, start: { agl: 40, vy: -1 }, goal: { noTouch: true, survive: true } });
  for (let seed = 1; seed <= 30; seed++) {
    const r = S.run(sk, P.pilot(sk, () => ({ target: 3 }), K.players.novice, seed), { record: 6 });
    if (!r.ok) { const e = CF.explain(sk, r.mask); out.push({ case: 'Tiefflug Anfänger, Seed ' + seed, failed: r.reason, at: f(r.tEnd, 1), lastChance: B.pointOfNoReturn(sk, r.rec), ...strip(e) }); break; }
  }
  save('counterfactual.json', out);
  for (const o of out) console.log('\n' + o.case + '\n  ' + o.sentence + '\n  ' + o.why);
  function strip(e) { if (!e.found) return e; const { plan, compare, ...rest } = e; return { ...rest, compare: { ...compare } }; }
}

// PUZZLES.md aus den Ergebnisdateien schreiben (Auswahl, Box, Tiefflug).
function report() {
  const read = (n) => (fs.existsSync(path.join(OUT, n)) ? JSON.parse(fs.readFileSync(path.join(OUT, n), 'utf8')) : null);
  const pz = read('puzzles.json'), bx = read('box.json'), sk = read('skim.json'), L = [];
  const pc = (v) => (v == null ? '–' : Math.round(v * 100) + ' %'), dirOf = (v) => `${Math.abs(v)} m/s to the ${v < 0 ? 'left' : 'right'}`, wind = (w) => (w.layers.length === 1 ? dirOf(w.layers[0].speed) : w.layers.map((l) => (l.to == null ? `${dirOf(l.speed)} above ${Math.max(l.from, 0)} m` : `${dirOf(l.speed)} below ${l.to} m`)).join(', '));
  const task = (p) => {
    const q = p.scenario, st = q.start, g = q.goal, top = q.terrain ? q.terrain.reduce((a, b) => (b[1] > a[1] ? b : a)) : null;
    const from = `Start ${st.agl} m up` + (st.vy ? `, sinking ${+(-st.vy).toFixed(2)} m/s` : ', level') + (st.dT ? `, ${-st.dT} K too cold` : '') + `. Wind ${wind(q.wind)}.`;
    const ridge = top && top[1] > 0 ? ` Ridge ${top[1]} m high at x = ${top[0]} m.` : '';
    if (g.land) return `${from}${ridge} Land between ${g.land.x0} and ${g.land.x1} m at no more than ${g.land.soft} m/s.` + (q.fuel === 0 ? ` Burner dead, one ${q.ballast.kg} kg bag.` : q.fuel < 1e9 ? ` ${q.fuel} s of burner.` : '');
    const c = g.corridors[0]; return `${from} Between x = ${c.x0} and ${c.x1} m stay ${Math.round(c.lo)} to ${Math.round(c.hi)} m above ground.`;
  };
  const groups = [['delay', 'C · One burn over the ridge', 'Act before you need it. The basket answers eight seconds after the flame, and the ridge does not wait.', 'One burn (start, length)'],
    ['coast', 'C · One burn through a window', 'Stop before you are there. Almost all of the climb happens after the flame is out.', 'One burn (start, length)'],
    ['cooling', 'D · Down from altitude on a few seconds of fuel', 'Doing nothing is a descent that keeps getting faster. Fuel only bends it, and the wind changes on the way down.', 'Two burns, fuel-limited'],
    ['mass', 'F · Burner out, one sandbag', 'Weight is the only control that cannot be taken back. Too early and the balloon floats past the field, too late and it hits hard.', 'One drop (time)'],
    ['rhythm', 'B · Through a narrow band', 'Holding a height is a rhythm of short burns, not a setting. Open-loop plans are fragile here; feedback is what makes it possible.', 'Two burns, or continuous correction']];
  L.push('# Candidate puzzles', '', 'Generated by `node docs/feel/opening/research/cli.cjs report` from `results/puzzles.json`, `results/box.json` and `results/skim.json`. Do not edit by hand.', '',
    'Each candidate is the best of several hundred generated instances of its kind (selection measure: `quality` in `lib/puzzles.cjs`). Every one has a witness solution flown in the simulator.',
    'Regenerate any instance with `Z.generate(type, seed)`; the id carries type and seed. All times are model seconds unless marked real.', '',
    'Reading the columns: **area** is the share of the searched control space that solves the task (small means precise, large means it can be won by accident). **Islands** counts separate solution regions on the search grid. More than one can mean fundamentally different ways to win, but a thin solution line also breaks into one-cell islands (`DIARY.md`, failed approach 3).',
    '**Tolerance** is how far every timing may be off around the most robust solution, in real seconds at time scale 3. **±200 ms** is the success rate when each timing is off by up to 200 ms real, at time scales 1, 3 and 8.5.',
    '**Masher** is a random presser of burner and vent (it never drops ballast, so its column says nothing for single-bag tasks). **Players** are noisy executions of the best plan by the novice, regular and expert models at time scale 3 (band and window tasks: the regular closed-loop pilot at 3 in brackets). **Rescue** is the share of spoiled first burns that a second burn can still save.', '');
  if (pz) {
    L.push('## Generator overview', '', '| Kind | Generated | Solvable | Proven impossible | No solution found | Won by doing nothing | Random presser wins over 10 % | Several islands | Median area | Good candidates |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const r of pz.summary) L.push(`| ${r.type} | ${r.generated} | ${r.solvable} | ${r.provenImpossible} | ${r.notFound} | ${r.idleWins} | ${r.masherOver10pct} | ${r.type === 'glide' || r.type === 'band' ? 'n/a (sampled)' : r.multiIsland} | ${r.medianArea == null ? '–' : (r.medianArea * 100).toFixed(1) + ' %'} | ${r.goodCandidates} |`);
    L.push('');
    for (const [key, title, insight, fam] of groups) {
      const rows = pz.picked.filter((p) => p.insight === key); if (!rows.length) continue;
      L.push(`## ${title}`, '', `**Insight:** ${insight}`, '', `Controls: ${fam}.`, '', '| Id | Task | Witness | Area | Islands | Tolerance (real s at ×3) | ±200 ms at ×1 / ×3 / ×8.5 | Masher | Players nov / reg / exp | Rescue |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
      for (const p of rows) L.push(`| ${p.id} | ${task(p)} | ${p.best.join(', ')} | ${(p.area * 100).toFixed(1)} % | ${p.islands ?? '–'} | ${p.tolerance ? (p.tolerance / 3).toFixed(2) : '–'} | ${pc(p.p200[1])} / ${pc(p.p200[3])} / ${pc(p.p200[8.5])} | ${pc(p.masher)} | ${pc(p.human.novice)} / ${pc(p.human.regular)} / ${pc(p.human.expert)}${p.closed ? ' (' + pc(p.closed['regular@3']) + ')' : ''} | ${pc(p.recovery)} |`);
      L.push('');
    }
  }
  if (bx) {
    L.push('## E · The box', '', '**Insight:** Height is direction. Out in the low layer, back in the high one, and the descent has to start before the launch field comes back into view.', '',
      'Controls: continuous. Flown by the closed-loop pilot model over 56 flight plans (turn point, cruise heights, descent point, sink rate). Success = cross the far line, then land on the field at no more than 2.5 m/s.', '',
      '| Id | Low layer top (m) | High layer base (m) | Far line (m) | Field half-width (m) | Plans that work | Best time (s) | Burner (s) | Expert ×3 | Regular ×3 | Regular ×8.5 |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const r of bx.rows) L.push(`| ${r.id} | ${r.z1} | ${r.z2} | −${r.far} | ${r.field} | ${r.solutions} | ${r.bestTime ?? '–'} | ${r.burnSec ?? '–'} | ${pc(r['expert@3'])} | ${pc(r['regular@3'])} | ${pc(r['regular@8.5'])} |`);
    L.push('');
  }
  if (sk) {
    L.push('## A · As low as you dare', '', '**Insight:** The ground is not the danger, the delay is. How low a pilot can hold is set by how late they may act, and that depends on the time scale more than on skill.', '',
      'Task: 300 model seconds without touching the ground; score is the mean height. The table gives the lowest target height each player model holds in 12 of 12 flights. Use it to set medal heights.', '',
      '| Ground | Player model | Time scale | Lowest safe target (m) | Mean height flown (m) | Lowest point (m) | Burns per real minute |', '| --- | --- | --- | --- | --- | --- | --- |');
    for (const r of sk.rows) L.push(`| ${r.land} | ${r.player} | ${r.timeScale} | ${r.target ?? 'none up to 40'} | ${r.meanAgl ?? '–'} | ${r.minAgl ?? '–'} | ${r.pulsesPerRealMinute ?? '–'} |`);
    L.push('');
  }
  fs.writeFileSync(path.join(__dirname, 'PUZZLES.md'), L.join('\n') + '\n'); console.log('→ PUZZLES.md');
}

const all = { dynamics, recovery, skim, box, counterfactual };
if (cmd === 'all') for (const k of Object.keys(all)) all[k]();
else if (all[cmd]) all[cmd]();
else if (cmd === 'puzzles') puzzles();
else if (cmd === 'select') select();
else if (cmd === 'report') report();
else console.log('Versuche: dynamics | recovery | skim | puzzles --type hop|ring|glide|bag|band --n 400 --seed 1 | select | report | box | counterfactual | all');
