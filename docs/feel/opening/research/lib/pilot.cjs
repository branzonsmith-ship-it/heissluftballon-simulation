// Vorgriffstabellen und Piloten (ideal und fehlerhaft). Alles kopflos und deterministisch (Seed).
//
// Zwei Tabellen über (vy, dT) mit dT = Innentemperatur − Schwebetemperatur:
//   loss(vy,dT)  Höhe, die der Ballon bei sofortigem Dauerbrenner noch verliert, bis er nicht mehr sinkt
//   gain(vy,dT)  Höhe, die er ohne Brenner und Ventil noch gewinnt, bis er nicht mehr steigt
// Sie hängen nur schwach von der Flughöhe ab (gerechnet bei tables.refAgl) und sind das, was ein Pilot „im Gefühl“ haben muss.
'use strict';
const S = require('./sim.cjs');
const { K, C, BURN, VENT, DROP } = S;

function probe(sc, mass, vy, dT, burner, stopAt) { // senkrechter Einzelversuch im Schnellrechenwerk
  const dt = K.dt, h0 = K.tables.refAgl;
  const q = { ...sc, terrain: null, wind: K.wind.calm, mass, ballast: { count: 0, kg: 0 }, start: { x: 0, agl: h0, vy, vx: 0, dT, T: null }, fuel: Infinity };
  const e = S.fastEngine(q), s = e.s, N = Math.round(K.tables.maxTime / dt);
  let ext = h0, i = 0;
  for (; i < N; i++) {
    if (burner ? s.vy >= stopAt : s.vy <= 0) break;
    e.step(burner, 0, -1e9, 0, dt);
    if (burner ? s.h < ext : s.h > ext) ext = s.h;
  }
  return { delta: Math.abs(ext - h0), time: i * dt };
}
const cache = new Map();
function tables(sc, mass, stopAt = 0) {
  const key = [sc.groundTemp, sc.volume, mass, stopAt].join('|');
  if (cache.has(key)) return cache.get(key);
  const [v0, v1, dv] = K.tables.vy, [d0, d1, dd] = K.tables.dT, nv = Math.round((v1 - v0) / dv) + 1, nd = Math.round((d1 - d0) / dd) + 1;
  const L = new Float64Array(nv * nd), G = new Float64Array(nv * nd), LT = new Float64Array(nv * nd);
  for (let i = 0; i < nv; i++) for (let j = 0; j < nd; j++) {
    const vy = v0 + i * dv, dT = d0 + j * dd, a = probe(sc, mass, vy, dT, 1, stopAt);
    L[i * nd + j] = a.delta; LT[i * nd + j] = a.time; G[i * nd + j] = probe(sc, mass, vy, dT, 0, 0).delta;
  }
  const look = (A) => (vy, dT) => {
    const fi = Math.min(nv - 1.001, Math.max(0, (vy - v0) / dv)), fj = Math.min(nd - 1.001, Math.max(0, (dT - d0) / dd));
    const i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j;
    return (1 - a) * ((1 - b) * A[i * nd + j] + b * A[i * nd + j + 1]) + a * ((1 - b) * A[(i + 1) * nd + j] + b * A[(i + 1) * nd + j + 1]);
  };
  const t = { loss: look(L), gain: look(G), lossTime: look(LT), raw: { L, G, LT, nv, nd } };
  cache.set(key, t);
  return t;
}

// Senkrechte Beschleunigung im Zustand (h, vy, T, mass), dieselbe Kräftebilanz wie das Modell.
function accel(sc, h, vy, T, mass) {
  const a = S.air(sc.groundTemp, h), V = sc.volume, rhoIn = a.p / (C.R_AIR * T);
  const F = (a.rhoOut - rhoIn) * V * C.G - mass * C.G - 0.5 * a.rhoOut * C.CD_VERTICAL * S.areaOf(V) * vy * Math.abs(vy);
  return F / (mass + rhoIn * V + C.ADDED_MASS * a.rhoOut * V);
}

// Pilot als Regler. schedule(obs) → {target, floor, land, vLand, vent, drop}, Höhen in m über dem Gelände voraus.
// Brenner, wenn die Beschleunigung unter der gewünschten liegt (Kaskade unten). Dazu die Rettungsgrenze aus der
// loss-Tabelle als harte Untergrenze. skill: Eintrag aus tuning.players (Verzögerung, Aufmerksamkeit, Mindeststoß in REALEN s).
function pilot(sc, schedule, skill, seed = 1) {
  const r = S.rng(seed), ts = sc.timeScale, dt = K.dt, lam = K.pilot.lambda;
  const delay = Math.round(skill.delay * ts / dt), tick = Math.max(1, Math.round(skill.attention * ts / dt)), minPulse = Math.round(skill.minPulse * ts / dt);
  const hist = [], look = sc.terrain ? (x0, x1) => { let m = -Infinity; for (let k = 0; k <= 8; k++) m = Math.max(m, S.terrainAt(sc.terrain, x0 + (x1 - x0) * k / 8)); return m; } : () => 0;
  let i = 0, bits = 0, hold = 0, vNoise = 0;
  return (obs) => {
    hist.push([obs.x, obs.h, obs.vy, obs.vx, obs.T, obs.mass]);
    const idx = hist.length - 1 - delay;
    if (hold > 0) hold--;
    if (i++ % tick !== 0 || idx < 0 || hold > 0) return bits;
    const [x, h, vy0, vx, T, mass] = hist[idx];
    if (skill.noiseV) vNoise = 0.7 * vNoise + 0.3 * S.gauss(r) * skill.noiseV;
    const vy = vy0 + vNoise, goal = schedule({ t: obs.t, x, h, vy, vx, ballast: obs.ballast, fuel: obs.fuel, onGround: obs.onGround });
    const tab = tables(sc, mass), dT = T - S.equilibriumTemp(sc, h, mass), a = skill.belief * accel(sc, h, vy, T, mass);
    const ahead = look(x, x + vx * (tab.lossTime(vy, dT) + 6));
    let b = 0;
    // Kaskade mit Begrenzung: Höhenfehler → gewünschte Steigrate → gewünschte Beschleunigung (höchstens aMax).
    const sat = (v, m) => Math.max(-m, Math.min(m, v)), Kp = K.pilot;
    const vDes = goal.land ? -(goal.vLand ?? Kp.vLand) : Math.max(-Kp.vDown, Math.min(Kp.vUp, -(lam / 2) * (h - ahead - goal.target)));
    const aDes = sat((goal.land ? 1 / Kp.landLead : 2 * lam) * (vDes - vy), Kp.aMax);
    if (a < aDes) b = BURN; else if (goal.vent && a > aDes + Kp.ventAt) b = VENT;
    // Vorgriff nach oben: Reicht der Schwung schon bis zum Ziel, kommt der Rest von allein.
    if (!goal.land && b === BURN && vy > 0 && h + skill.belief * tab.gain(vy, dT) > ahead + goal.target) b = 0;
    if (!goal.land && vy < 0 && h - ahead - (goal.floor ?? 0) <= skill.belief * tab.loss(vy, dT) + skill.margin) b = BURN;
    if (goal.drop) b |= DROP;
    if ((b & 3) !== (bits & 3)) hold = minPulse;
    bits = b;
    return bits;
  };
}

// Offene Steuerung mit Bedienfehlern: Zeitpunkte und Dauern eines Plans streuen (reale Sekunden · timeScale).
function noisyPlan(plan, skill, r, timeScale) {
  const j = () => S.gauss(r) * skill.timing * timeScale + skill.delay * timeScale * 0, d = (x) => Math.max(K.dt, x * (1 + S.gauss(r) * skill.duration));
  return { burns: (plan.burns || []).map(([t, x]) => [Math.max(0, t + j()), d(x)]), vents: (plan.vents || []).map(([t, x]) => [Math.max(0, t + j()), d(x)]), drops: (plan.drops || []).map((t) => Math.max(0, t + j())) };
}
// Gleichverteilter Zeitfehler ±err (Modellsekunden) auf alle Zeitpunkte und Dauern: „200 ms daneben“.
function shiftedPlan(plan, err, r) {
  const j = () => (2 * r() - 1) * err;
  return { burns: (plan.burns || []).map(([t, x]) => [Math.max(0, t + j()), Math.max(K.dt, x + j())]), vents: (plan.vents || []).map(([t, x]) => [Math.max(0, t + j()), Math.max(K.dt, x + j())]), drops: (plan.drops || []).map((t) => Math.max(0, t + j())) };
}
// Zufallsdrücker: prüft, ob ein Level versehentlich gelingt.
function masher(seed, pBurn = 0.25, mean = 3) {
  const r = S.rng(seed); let left = 0, bits = 0;
  return () => { if (left-- <= 0) { bits = r() < pBurn ? BURN : r() < 0.1 ? VENT : 0; left = Math.round(-Math.log(1 - r()) * mean / K.dt); } return bits; };
}

module.exports = { probe, tables, accel, pilot, noisyPlan, shiftedPlan, masher };
