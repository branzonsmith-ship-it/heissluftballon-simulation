// Kopfloser Flugsimulator für die Forschung. Zwei Rechenwerke mit derselben Schnittstelle:
//   'real'  ruft HB.physics.balloon.step unverändert auf (Referenz, für Belege und Wiederholungen).
//   'fast'  rechnet dieselben Formeln ohne Objekte (für Suche und Massenläufe). test/ prüft die Gleichheit.
// Zeit- und Einheitenkonvention: ../tuning.js.
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..', '..', '..');
for (const f of ['src/state', 'src/physics/constants', 'src/physics/atmosphere', 'src/physics/balloon']) require(path.join(ROOT, f + '.js'));
const HB = globalThis.HB, C = HB.physics.constants, BAL = HB.physics.balloon;
const K = require('../tuning.js');
const BURN = 1, VENT = 2, DROP = 4;
const EXP = C.G / (C.R_AIR * C.LAPSE);

function rng(seed) { // mulberry32, 0..1
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

// Gleiche Schnittstelle wie wind/: createWindField(profile).wind(x,h,t) → {u,w}. Schichten wie im Platzhalter von 07.
function createWindField(profile) {
  if (profile && typeof profile.wind === 'function') return profile;
  const layers = profile.layers, blend = profile.blend || K.wind.blend;
  function u(x, h) {
    let sum = 0, ws = 0;
    for (const L of layers) {
      const top = L.to == null ? Infinity : L.to;
      const w = Math.max(0, Math.min(1, 0.5 + Math.min(h - L.from, top - h) / blend));
      sum += w * L.speed; ws += w;
    }
    return ws ? sum / ws : 0;
  }
  return { wind: (x, h, t) => ({ u: u(x, h), w: 0 }), u, layers: () => layers.slice() };
}
const fields = new WeakMap();
function fieldOf(sc) { let f = fields.get(sc); if (!f) { f = createWindField(sc.wind); fields.set(sc, f); } return f; }
const windU = (f, x, h, t) => (f.u ? f.u(x, h, t) : f.wind(x, h, t).u);

function terrainAt(terrain, x) {
  if (!terrain || !terrain.length) return 0;
  if (x <= terrain[0][0]) return terrain[0][1];
  for (let i = 1; i < terrain.length; i++) if (x <= terrain[i][0]) {
    const a = terrain[i - 1], b = terrain[i];
    return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
  }
  return terrain[terrain.length - 1][1];
}
const groundAt = (sc, x) => (sc.terrain ? terrainAt(sc.terrain, x) : 0);

function air(groundTemp, h) {
  const hc = Math.min(Math.max(h, 0), 11000), tOut = groundTemp - C.LAPSE * hc;
  const p = C.P0 * Math.pow(1 - (C.LAPSE * hc) / groundTemp, EXP);
  return { tOut, p, rhoOut: p / (C.R_AIR * tOut) };
}
function equilibriumTemp(sc, h, mass) {
  const a = air(sc.groundTemp, h), need = a.rhoOut - mass / sc.volume;
  return need > 0 ? a.p / (C.R_AIR * need) : Infinity;
}
const areaOf = (V) => { const r = Math.cbrt((3 * V) / (4 * Math.PI)); return Math.PI * r * r; };

function scenario(o = {}) {
  const b = K.base;
  return { name: o.name || 'scenario', groundTemp: o.groundTemp ?? b.groundTemp, volume: o.volume ?? b.volume, mass: o.mass ?? b.mass,
    ballast: { ...b.ballast, ...(o.ballast || {}) }, fuel: o.fuel ?? b.fuel, wind: o.wind || K.wind.calm, terrain: o.terrain || null,
    start: { ...b.start, ...(o.start || {}) }, horizon: o.horizon ?? b.horizon, t0: o.t0 ?? K.wind.t0,
    timeScale: o.timeScale ?? b.timeScale, goal: o.goal || {}, meta: o.meta || {} };
}
function initial(sc) {
  const g0 = groundAt(sc, sc.start.x), h = g0 + sc.start.agl, mass = sc.mass + sc.ballast.count * sc.ballast.kg;
  const T = sc.start.T ?? Math.min(C.MAX_INNER_TEMP, equilibriumTemp(sc, h, mass) + sc.start.dT);
  const onGround = sc.start.agl <= 0;
  return { x: sc.start.x, h, vx: onGround ? 0 : (sc.start.vx ?? windU(fieldOf(sc), sc.start.x, h, sc.t0)), vy: onGround ? 0 : sc.start.vy, T, mass, onGround };
}
// Szenario, das in einem gegebenen Flugzustand beginnt (für Rettungsfragen mitten im Flug).
function fromState(sc, s, ballastLeft, o = {}) {
  const n = ballastLeft ?? sc.ballast.count;
  return { ...sc, ...o, mass: s.mass - n * sc.ballast.kg, ballast: { ...sc.ballast, count: n },
    start: { x: s.x, agl: s.h - groundAt(sc, s.x), vy: s.vy, vx: s.vx, T: s.T, dT: 0 } };
}

function realEngine(sc) {
  const s = initial(sc);
  const st = HB.state.createState({
    params: { groundTemp: sc.groundTemp, windLayers: [{ from: -1e9, to: null, speed: 0 }], volume: sc.volume, emptyMass: s.mass, passengers: 0 },
    balloon: { x: s.x, altitude: s.h, vx: s.vx, vy: s.vy, innerTemp: s.T } });
  st.balloon.onGround = s.onGround;
  return { s, st,
    step(burner, vent, g0, u, dt) {
      st.controls.burner = !!burner; st.controls.vent = !!vent; st.params.windLayers[0].speed = u;
      BAL.step(st, dt, g0);
      let ts = -1; for (const e of st.events) if (e.type === 'touchdown') ts = e.speed;
      st.events.length = 0;
      const b = st.balloon; s.x = b.x; s.h = b.altitude; s.vx = b.vx; s.vy = b.vy; s.T = b.innerTemp; s.onGround = b.onGround;
      return ts;
    },
    drop(kg) { st.params.emptyMass -= kg; s.mass -= kg; } };
}
function fastEngine(sc) {
  const s = initial(sc), V = sc.volume, Gt = sc.groundTemp, area = areaOf(V);
  return { s,
    step(burner, vent, g0, u, dt) {
      const hc = Math.min(Math.max(s.h, 0), 11000), tOut = Gt - C.LAPSE * hc;
      const p = C.P0 * Math.pow(1 - (C.LAPSE * hc) / Gt, EXP);
      const rhoOut = p / (C.R_AIR * tOut), rhoIn = p / (C.R_AIR * s.T);
      const dragY = -0.5 * rhoOut * C.CD_VERTICAL * area * s.vy * Math.abs(s.vy);
      const rel = s.vx - u, dragX = -0.5 * rhoOut * C.CD_HORIZONTAL * area * rel * Math.abs(rel);
      let sumY = rhoOut * V * C.G + -rhoIn * V * C.G + -s.mass * C.G + dragY;
      if (s.h <= g0 && sumY < 0) sumY = 0;
      const innerAir = rhoIn * V;
      const dT = (burner ? C.BURNER_POWER / (innerAir * C.CP_AIR) : 0) - (C.ENVELOPE_LOSS + (vent ? C.VENT_LOSS : 0)) * (s.T - tOut);
      s.T = Math.min(C.MAX_INNER_TEMP, Math.max(tOut, s.T + dT * dt));
      const inertia = s.mass + innerAir + C.ADDED_MASS * (rhoOut * V), was = s.onGround;
      s.vy += (sumY / inertia) * dt;
      if (was) { s.vx = 0; if (s.vy < 0) s.vy = 0; } else s.vx += (dragX / inertia) * dt;
      s.h += s.vy * dt; s.x += s.vx * dt;
      let ts = -1;
      if (s.h <= g0) { if (!was) ts = -s.vy; s.h = g0; s.vy = 0; s.onGround = true; }
      else if (was && s.h > g0 + 0.05) s.onGround = false;
      return ts;
    },
    drop(kg) { s.mass -= kg; } };
}

// Plan {burns:[[t0,dauer]], vents:[[t0,dauer]], drops:[t]} ↔ Bitmaske je Schritt.
function planToMask(plan, horizon) {
  const dt = K.dt, N = Math.round(horizon / dt), m = new Uint8Array(N);
  const paint = (list, bit) => { for (const [t0, d] of list || []) { const a = Math.max(0, Math.round(t0 / dt)), b = Math.min(N, Math.round((t0 + d) / dt)); for (let i = a; i < b; i++) m[i] |= bit; } };
  paint(plan.burns, BURN); paint(plan.vents, VENT);
  for (const t of plan.drops || []) { const i = Math.round(t / dt); if (i >= 0 && i < N) m[i] |= DROP; }
  return m;
}
function maskToPlan(mask) {
  const dt = K.dt, plan = { burns: [], vents: [], drops: [] };
  for (const [bit, list] of [[BURN, plan.burns], [VENT, plan.vents]]) {
    let a = -1;
    for (let i = 0; i <= mask.length; i++) {
      const on = i < mask.length && (mask[i] & bit);
      if (on && a < 0) a = i; else if (!on && a >= 0) { list.push([a * dt, (i - a) * dt]); a = -1; }
    }
  }
  for (let i = 0; i < mask.length; i++) if (mask[i] & DROP) plan.drops.push(i * dt);
  return plan;
}

// Ziel prüfen. Felder von sc.goal (alle optional):
//   noTouch            Bodenkontakt ist ein Fehlschlag
//   land {x0,x1,soft}  Flug endet beim ersten Aufsetzen; Erfolg in [x0,x1] mit Sinkrate ≤ soft
//   ceiling            größte erlaubte Höhe über Grund
//   corridors [{x0,x1,lo,hi}]  solange x im Abschnitt: lo ≤ Höhe über Grund ≤ hi; muss durchquert werden
//   reach [{x,dir}]    x in Richtung dir (±1) überqueren
//   survive            Erfolg erst am Ende des Horizonts
function makeJudge(sc) {
  const g = sc.goal || {}, startX = sc.start.x;
  const cors = (g.corridors || []).map((c) => ({ ...c, state: 0 })), reach = (g.reach || []).map((r) => ({ ...r, done: false }));
  let fail = null, landed = null, sum = 0, n = 0, prevX = startX;
  const open = () => cors.some((c) => c.state !== 2) || reach.some((r) => !r.done);
  return {
    step(t, s, ts, agl) {
      sum += agl; n++;
      if (g.ceiling != null && agl > g.ceiling) { fail = 'ceiling'; return 2; }
      for (const c of cors) {
        if (s.x >= c.x0 && s.x <= c.x1) {
          c.state = 1;
          if (agl < c.lo) { fail = 'corridor-low'; return 2; }
          if (agl > c.hi) { fail = 'corridor-high'; return 2; }
        } else if (c.state === 1) c.state = (startX < c.x0 ? s.x > c.x1 : startX > c.x1 ? s.x < c.x0 : true) ? 2 : 0;
      }
      for (const r of reach) if (!r.done && (r.dir > 0 ? prevX < r.x && s.x >= r.x : prevX > r.x && s.x <= r.x)) r.done = true;
      prevX = s.x;
      if (ts >= 0) {
        if (g.land) { landed = { x: s.x, speed: ts, t }; return 2; }
        if (g.noTouch) { fail = 'touch'; return 2; }
      }
      return !g.land && !g.survive && (cors.length || reach.length) && !open() ? 2 : 0;
    },
    final() {
      let reason = fail;
      if (!reason && g.land) reason = !landed ? 'timeout' : landed.x < g.land.x0 || landed.x > g.land.x1 ? 'missed-field' : landed.speed > g.land.soft ? 'hard-landing' : null;
      if (!reason && cors.some((c) => c.state !== 2)) reason = 'corridor-unfinished';
      if (!reason && reach.some((r) => !r.done)) reason = 'unreached';
      return { ok: !reason, reason: reason || 'ok', meanAgl: n ? sum / n : null, landed };
    },
  };
}

// Ein Flug. ctrl: Uint8Array (Bitmaske) oder Funktion(obs) → Bits. opt: {engine, judge:false, record: n}
function run(sc, ctrl, opt = {}) {
  const dt = K.dt, N = Math.round(sc.horizon / dt), eng = (opt.engine === 'real' ? realEngine : fastEngine)(sc), s = eng.s;
  const field = fieldOf(sc), flat = !sc.terrain, judge = opt.judge === false ? null : makeJudge(sc);
  const mask = new Uint8Array(N), isMask = ctrl instanceof Uint8Array;
  let fuel = sc.fuel, ballast = sc.ballast.count, burn = 0, vent = 0, minAgl = Infinity, maxH = -Infinity, touch = null, i = 0;
  const rec = opt.record ? { every: opt.record, t: [], x: [], h: [], vy: [], vx: [], T: [], mass: [], ballast: [], bits: [] } : null;
  const obs = { t: 0, x: 0, h: 0, agl: 0, vx: 0, vy: 0, T: 0, mass: 0, fuel: 0, ballast: 0, onGround: false, ground: 0 };
  for (; i < N; i++) {
    const t = i * dt, g0 = flat ? 0 : terrainAt(sc.terrain, s.x);
    let bits;
    if (isMask) bits = i < ctrl.length ? ctrl[i] : 0;
    else { obs.t = t; obs.x = s.x; obs.h = s.h; obs.agl = s.h - g0; obs.vx = s.vx; obs.vy = s.vy; obs.T = s.T; obs.mass = s.mass; obs.fuel = fuel; obs.ballast = ballast; obs.onGround = s.onGround; obs.ground = g0; bits = ctrl(obs) | 0; }
    if ((bits & BURN) && fuel <= 0) bits &= ~BURN;
    if (bits & DROP) { if (ballast > 0) { ballast--; eng.drop(sc.ballast.kg); } else bits &= ~DROP; }
    mask[i] = bits;
    if (bits & BURN) { fuel -= dt; burn++; }
    if (bits & VENT) vent++;
    if (rec && i % rec.every === 0) { rec.t.push(t); rec.x.push(s.x); rec.h.push(s.h); rec.vy.push(s.vy); rec.vx.push(s.vx); rec.T.push(s.T); rec.mass.push(s.mass); rec.ballast.push(ballast); rec.bits.push(bits); }
    const ts = eng.step(bits & BURN, bits & VENT, g0, windU(field, s.x, s.h, sc.t0 + t), dt);
    const agl = s.h - (flat ? 0 : terrainAt(sc.terrain, s.x));
    if (agl < minAgl) minAgl = agl;
    if (s.h > maxH) maxH = s.h;
    if (ts >= 0 && !touch) touch = { t: t + dt, x: s.x, speed: ts };
    if (judge && judge.step(t + dt, s, ts, agl)) { i++; break; }
  }
  const out = judge ? judge.final() : { ok: null, reason: 'unjudged' };
  return { ...out, steps: i, tEnd: i * dt, mask: mask.slice(0, i), touch, minAgl, maxH, burnSec: burn * dt, ventSec: vent * dt,
    ballastLeft: ballast, fuelLeft: fuel, end: { x: s.x, h: s.h, vx: s.vx, vy: s.vy, T: s.T, mass: s.mass, onGround: s.onGround }, rec };
}
const fly = (sc, plan, opt) => run(sc, planToMask(plan, sc.horizon), opt);

// Echtes Windmodul (ES-Modul) für Vergleichsläufe: await realWind('albuquerque') → Profil für scenario({wind})
async function realWind(id) {
  const { createWindField: make } = await import(path.join(ROOT, 'wind', 'index.js'));
  const { loadProfile } = await import(path.join(ROOT, 'wind', 'profiles.js'));
  return make(await loadProfile(id));
}

module.exports = { HB, C, K, ROOT, BURN, VENT, DROP, rng, gauss, createWindField, fieldOf, windU, terrainAt, groundAt, air, equilibriumTemp, areaOf,
  scenario, initial, fromState, realEngine, fastEngine, planToMask, maskToPlan, makeJudge, run, fly, realWind };
