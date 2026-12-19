// Beweisbare Außenhüllen des erreichbaren Bereichs (für den diskreten Simulator mit dt aus tuning.js).
//
// Idee: Wir führen obere und untere Schranken für (h, vy, T, x, vx) mit, die für JEDE Steuerfolge gelten.
// Alle höhenabhängigen Größen werden über dem ganzen möglichen Höhenband so gewählt, dass sie die Schranke
// begünstigen (Intervallrechnung). Die Schrittabbildung ist in vy, vx und T monoton steigend, solange
// 2·c·|v|·dt/M < 1 gilt; das wird in jedem Schritt geprüft (sound=false, falls verletzt).
// Folge: Sinkt selbst die obere Schranke auf den Boden, ist Bodenkontakt BEWIESEN unvermeidbar.
// Gleitkommarundung ist nicht eingerechnet (Größenordnung 1e-12 m; Schwelle eps unten).
//
// Nicht eingerechnet: Brennstoffgrenze (die Hülle nimmt unbegrenzten Brennstoff an, bleibt also gültig,
// ist aber bei knappem Brennstoff lose). Wind wird über dem Band abgetastet (windStep), nicht intervallgenau.
'use strict';
const S = require('./sim.cjs');
const { C, K } = S;

function envelopes(sc, s0, horizon, opt = {}) {
  const dt = K.dt, N = Math.round(horizon / dt), V = sc.volume, Gt = sc.groundTemp, area = S.areaOf(V), g = C.G;
  const hs = sc.terrain ? sc.terrain.map((p) => p[1]) : [0], gMin = Math.min(...hs), gMax = Math.max(...hs);
  const mMax = s0.mass, mMin = s0.mass - (opt.ballastLeft ?? sc.ballast.count) * sc.ballast.kg;
  const field = S.fieldOf(sc), every = K.bounds.sampleEvery, free = !!opt.free;
  let hLo = s0.h, hHi = s0.h, vLo = s0.vy, vHi = s0.vy, TLo = s0.T, THi = s0.T, xLo = s0.x, xHi = s0.x, uLo = s0.vx, uHi = s0.vx;
  let sound = true, touchT = null, UMax = 0, UMin = 0;
  const out = { t: [], hLo: [], hHi: [], xLo: [], xHi: [], TLo: [], THi: [] };
  for (let i = 0; i < N; i++) {
    const bLo = Math.max(hLo, gMin), bHi = Math.max(hHi, bLo), low = S.air(Gt, bLo), high = S.air(Gt, bHi);
    if (i % every === 0) {
      out.t.push(i * dt); out.hLo.push(bLo); out.hHi.push(bHi); out.xLo.push(xLo); out.xHi.push(xHi); out.TLo.push(TLo); out.THi.push(THi);
      UMax = -Infinity; UMin = Infinity; // Wind über dem Band, etwas aufgeweitet für die nächsten Schritte
      const pad = (Math.abs(vLo) + Math.abs(vHi)) * every * dt + 1, a = bLo - pad, b = bHi + pad, n = Math.max(2, Math.ceil((b - a) / K.bounds.windStep));
      for (let j = 0; j <= n; j++) for (const x of [xLo, (xLo + xHi) / 2, xHi]) { const u = S.windU(field, x, a + (b - a) * j / n, sc.t0 + i * dt); if (u > UMax) UMax = u; if (u < UMin) UMin = u; }
    }
    // Temperatur: oben Dauerbrenner bei geringstem Verlust, unten Ventil offen ohne Brenner
    const qMax = C.BURNER_POWER / ((high.p / (C.R_AIR * THi)) * V * C.CP_AIR);
    const nTHi = Math.min(C.MAX_INNER_TEMP, Math.max(low.tOut, THi + (qMax - C.ENVELOPE_LOSS * (THi - low.tOut)) * dt));
    const nTLo = Math.min(C.MAX_INNER_TEMP, Math.max(high.tOut, TLo - (C.ENVELOPE_LOSS + C.VENT_LOSS) * (TLo - high.tOut) * dt));
    // Auftrieb (p/R)(1/T_aussen − 1/T_innen)·V·g, Widerstand, Trägheit
    const brHi = 1 / high.tOut - 1 / THi, liftHi = ((brHi >= 0 ? low.p : high.p) / C.R_AIR) * brHi * V * g;
    const brLo = 1 / low.tOut - 1 / TLo, liftLo = ((brLo >= 0 ? high.p : low.p) / C.R_AIR) * brLo * V * g;
    const cMax = 0.5 * low.rhoOut * C.CD_VERTICAL * area, cMin = 0.5 * high.rhoOut * C.CD_VERTICAL * area;
    const MMin = mMin + (high.p / (C.R_AIR * THi)) * V + C.ADDED_MASS * high.rhoOut * V;
    const MMax = mMax + (low.p / (C.R_AIR * TLo)) * V + C.ADDED_MASS * low.rhoOut * V;
    if (2 * cMax * Math.max(Math.abs(vLo), Math.abs(vHi), Math.abs(UMax - uLo), Math.abs(UMin - uHi)) * dt / MMin >= 1) sound = false;
    const FHi = liftHi - mMin * g + (vHi >= 0 ? -cMin : cMax) * vHi * vHi;
    const FLo = liftLo - mMax * g + (vLo >= 0 ? -cMax : cMin) * vLo * vLo;
    let nvHi = vHi + (FHi >= 0 ? FHi / MMin : FHi / MMax) * dt;
    const nvLo = vLo + (FLo >= 0 ? FLo / MMax : FLo / MMin) * dt;
    // Waagrecht: Widerstand zieht vx zum Wind; schnellste Annäherung nach oben, langsamste nach unten
    const kMax = 0.5 * low.rhoOut * C.CD_HORIZONTAL * area, kMin = 0.5 * high.rhoOut * C.CD_HORIZONTAL * area;
    const dHi = UMax - uHi, dLo = UMin - uLo;
    let nuHi = uHi + (dHi >= 0 ? kMax * dHi * dHi / MMin : -kMin * dHi * dHi / MMax) * dt;
    let nuLo = uLo + (dLo <= 0 ? -kMax * dLo * dLo / MMin : kMin * dLo * dLo / MMax) * dt;
    let nhHi = hHi + nvHi * dt;
    if (touchT == null && nhHi <= gMin + 1e-9) touchT = (i + 1) * dt; // obere Schranke am Boden: Kontakt bewiesen
    if (!free && bLo <= gMax + 1e-9) { // Bodenberührung möglich: Boden hält, vx = 0
      nvHi = Math.max(nvHi, 0); nhHi = Math.max(hHi + nvHi * dt, gMax); nuHi = Math.max(nuHi, 0); nuLo = Math.min(nuLo, 0);
    }
    THi = nTHi; TLo = nTLo; vHi = nvHi; vLo = nvLo; hHi = nhHi; hLo = Math.max(hLo + nvLo * dt, gMin);
    uHi = nuHi; uLo = nuLo; xHi += uHi * dt; xLo += uLo * dt;
    if (free && touchT != null) break;
  }
  return { ...out, touchT, sound };
}

// Kann der Ballon aus Zustand s (mit ballastLeft Säcken) den Boden noch `horizon` Sekunden lang meiden?
//   'possible'   bewiesen durch einen Zeugen: Dauerbrenner und aller Ballast sofort ab, im gewählten Rechenwerk geflogen
//   'impossible' bewiesen durch die obere Hülle
//   'unknown'    weder noch (Lücke zwischen Zeuge und Hülle)
function canAvoidGround(sc, s, ballastLeft, horizon = 60, engine = 'fast') {
  const q = S.fromState(sc, s, ballastLeft, { horizon, fuel: Infinity, goal: { noTouch: true, survive: true } });
  const w = S.run(q, () => S.BURN | S.DROP, { engine });
  if (w.ok) return { verdict: 'possible', minAgl: w.minAgl };
  const e = envelopes(sc, s, horizon, { ballastLeft, free: true });
  if (e.sound && e.touchT != null) return { verdict: 'impossible', touchBy: e.touchT, witnessTouch: w.touch && w.touch.t };
  return { verdict: 'unknown', witnessTouch: w.touch && w.touch.t };
}

// Ist ein Zielkasten {x0,x1,lo,hi} (Höhe absolut) innerhalb des Horizonts beweisbar unerreichbar?
function boxUnreachable(sc, s, box, horizon, ballastLeft) {
  const e = envelopes(sc, s, horizon, { ballastLeft });
  for (let i = 0; i < e.t.length; i++) if (e.xHi[i] >= box.x0 && e.xLo[i] <= box.x1 && e.hHi[i] >= box.lo && e.hLo[i] <= box.hi) return { proven: false, firstOverlap: e.t[i], sound: e.sound };
  return { proven: e.sound, sound: e.sound };
}

// Letzter Zeitpunkt auf einer aufgezeichneten Bahn (run(..., {record:n})), zu dem Rettung noch möglich war.
function pointOfNoReturn(sc, rec, horizon = 90) {
  let lastPossible = null, firstImpossible = null;
  for (let i = 0; i < rec.t.length; i++) {
    const s = { x: rec.x[i], h: rec.h[i], vx: rec.vx[i], vy: rec.vy[i], T: rec.T[i], mass: rec.mass[i] };
    const v = canAvoidGround(sc, s, rec.ballast[i], horizon).verdict;
    if (v === 'possible') lastPossible = rec.t[i];
    else if (v === 'impossible' && firstImpossible == null && lastPossible !== null) firstImpossible = rec.t[i];
    if (v !== 'possible' && firstImpossible != null) break;
  }
  return { lastPossible, firstImpossible };
}

module.exports = { envelopes, canAvoidGround, boxUnreachable, pointOfNoReturn };
