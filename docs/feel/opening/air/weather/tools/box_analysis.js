// Die Box in 80 Oktobermorgen: Klimatologie, Paarsuche, Pilotballon und Entscheidungswert.
// Aufruf: node tools/box_analysis.js   (schreibt results/box.json und results/box.md)
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { listHrrr, profileFor, readIsd } from '../lib/load.js';
import { createWindField } from '../lib/windfield.js';
import { flyPibal, observe, inferWinds, estimateAt } from '../lib/pibal.js';
import { WeatherSettings as K } from '../tuning.js';

const OUT = fileURLToPath(new URL('../results/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const isd = readIsd();

// ---------- Flug: kinematisch, der Ballon treibt mit dem mittleren Wind seiner Höhe ----------
// Plan: steigen auf h1, halten bis t1, wechseln auf h2, so absteigen, dass er bei horizon landet.
export function fly(windAt, plan, F = K.flight) {
  const dt = 5; let x = 0, h = 0, t = 0;
  const tDescent = F.horizon - plan.h2 / F.sink;
  while (t < F.horizon) {
    const target = t < plan.t1 ? plan.h1 : t < tDescent ? plan.h2 : 0;
    const dh = target - h, rate = dh > 0 ? Math.min(F.climb, dh / dt) : Math.max(-F.sink, dh / dt);
    x += windAt(h + rate * dt / 2) * dt; h = Math.max(0, h + rate * dt); t += dt;
  }
  return x;
}
const PLANS = [];
for (const h1 of [50, 100, 150, 250]) for (const t1 of [300, 600, 900, 1200, 1500]) for (let h2 = 100; h2 <= 1400; h2 += 100) PLANS.push({ h1, t1, h2 });
function best(windAt) {
  let b = null;
  for (const p of PLANS) { const x = fly(windAt, p); if (windAt.limit && Math.max(p.h1, p.h2) > windAt.limit) continue; if (!b || Math.abs(x) < Math.abs(b.x)) b = { plan: p, x }; }
  return b;
}

// ---------- alle Morgen ----------
const days = listHrrr().filter((d) => d.hourUtc === 13).map((d) => {
  const profile = profileFor(d.date, [13], { turbulence: { enabled: false } });
  const field = createWindField(profile), t = profile.t0;
  const u = (h) => field.sample(0, h, t).mean.along;
  const band = (lo, hi) => { const v = []; for (let z = lo; z <= hi; z += 10) v.push(u(z)); return v; };
  const low = mean(band(...K.box.lowBand)), up = band(...K.box.upperBand);
  const upMax = Math.max(...up), upMin = Math.min(...up);
  let reversal = null; for (let z = 30; z < 1500; z += 10) if (Math.sign(u(z)) !== Math.sign(low) && Math.abs(u(z)) > 0.3) { reversal = z; break; }
  const s10 = field.sample(0, 10, t), col = field.columns[0];
  const rec = col.record.levels[0];
  const ob = isd.obs.filter((o) => o.utc.startsWith(d.date + 'T12:5') && o.report === 'FM-15')[0] || null;
  // Stärke der Bodeninversion: wärmster Punkt der untersten 600 m minus unterstes Niveau
  let inv = 0; for (let z = 20; z <= 600; z += 20) inv = Math.max(inv, field.sample(0, z, t).T - rec.T);
  const type = low <= -K.box.minSpeed && upMax >= K.box.minSpeed ? 'box' : low >= K.box.minSpeed && upMin <= -K.box.minSpeed ? 'box-umgekehrt'
    : Math.abs(low) < K.box.minSpeed ? 'unten-still' : low < 0 ? 'durchgehend-sued' : 'durchgehend-nord';
  const windAt = (h) => u(Math.max(h, 0));
  const pick = best(windAt);
  return { date: d.date, type, low, upMax, upMin, hUpMax: K.box.upperBand[0] + 10 * up.indexOf(upMax), reversal, inversionK: inv,
    sfc: { along: s10.mean.along, cross: s10.mean.cross, T: rec.T, kind: 'analysis' },
    kabq: ob && { utc: ob.utc, dir: ob.wind_dir_from_deg, speed: ob.wind_speed_ms, T: ob.temp_K, type: ob.wind_type, kind: 'measured' },
    best: pick, field, windAt };
});

// ---------- Paarsuche: gleicher Boden, andere Entscheidung ----------
const kabqVec = (k) => (k && k.speed != null && (k.dir != null || k.speed === 0)) ? [-(k.speed) * Math.sin((k.dir ?? 0) * Math.PI / 180), -(k.speed) * Math.cos((k.dir ?? 0) * Math.PI / 180)] : null;
const pairs = [];
for (let i = 0; i < days.length; i++) for (let j = i + 1; j < days.length; j++) {
  const a = days[i], b = days[j];
  const dS = Math.hypot(a.sfc.along - b.sfc.along, a.sfc.cross - b.sfc.cross), dT = Math.abs(a.sfc.T - b.sfc.T), dLow = Math.abs(a.low - b.low);
  const ka = kabqVec(a.kabq), kb = kabqVec(b.kabq);
  const dK = ka && kb ? Math.hypot(ka[0] - kb[0], ka[1] - kb[1]) : null;
  if (dS > 0.7 || dT > 2.5 || dLow > 0.8 || dK == null || dK > 1.6) continue;
  const aOnB = fly(b.windAt, a.best.plan), bOnA = fly(a.windAt, b.best.plan);
  const regret = Math.abs(aOnB) - Math.abs(b.best.x) + Math.abs(bOnA) - Math.abs(a.best.x);
  pairs.push({ a: a.date, b: b.date, dSurfaceWind: dS, dSurfaceT: dT, dLowBand: dLow, dKabqWind: dK, aPlanOnB: aOnB, bPlanOnA: bOnA, regret });
}
pairs.sort((p, q) => q.regret - p.regret);

// ---------- Pilotballon: was verrät er, und wie sicher? ----------
function pibalStudy(day, seedBase = 1) {
  const truth = flyPibal(day.field, { t0: day.field.profile.t0 });
  const top = truth[truth.length - 1].h;
  const persistence = (h) => day.sfc.along;                // Bodenwind einfach nach oben getragen
  const trueBest = day.best;
  const runs = [];
  for (let s = 0; s < 40; s++) {
    const est = inferWinds(observe(truth, { seed: seedBase + s }));
    // Steigratenfehler dieses Durchgangs: gleichverteilt in ±ascentRateError, verschiebt alle Höhen gemeinsam
    const k = 1 + K.pibal.ascentRateError * (2 * ((s * 0.618034) % 1) - 1);
    const windEst = (h) => estimateAt(est, h / k) ?? estimateAt(est, est[est.length - 1].h);
    windEst.limit = top / k * 0.98;
    const pick = best(windEst);
    runs.push({ plan: pick.plan, miss: Math.abs(fly(day.windAt, pick.plan)), predicted: pick.x });
  }
  const pPlan = best(persistence);
  runs.sort((a, b) => a.miss - b.miss);
  return { top, optimalMiss: Math.abs(trueBest.x), optimalPlan: trueBest.plan, persistenceMiss: Math.abs(fly(day.windAt, pPlan.plan)), persistencePlan: pPlan.plan,
    pibalMissMedian: runs[20].miss, pibalMissP90: runs[36].miss, pibalMissMax: runs[39].miss, pibalPlans: [...new Set(runs.map((r) => r.plan.h2))].sort((a, b) => a - b) };
}
function firstDistinguishable(a, b) {
  const ta = flyPibal(a.field, { t0: a.field.profile.t0 }), tb = flyPibal(b.field, { t0: b.field.profile.t0 });
  const lim = 3 * Math.SQRT2 * K.pibal.sigmaPos;
  for (let i = 0; i < Math.min(ta.length, tb.length); i++) if (Math.abs(ta[i].x - tb[i].x) > lim) return { t: ta[i].t, h: ta[i].h, dx: ta[i].x - tb[i].x, limit: lim };
  return null;
}

// ---------- Tagestabelle: fester Flug, drei Wissensstände ----------
const FIXED = { h1: 150, t1: 600, h2: 600 };
const table = days.map((d) => {
  const truth = fly(d.windAt, FIXED), pers = fly(() => d.sfc.along, FIXED);
  const est = inferWinds(observe(flyPibal(d.field, { t0: d.field.profile.t0 }), { seed: 7 }));
  const pib = fly((h) => estimateAt(est, h) ?? estimateAt(est, est[est.length - 1].h), FIXED);
  const ps = pibalStudy(d);
  return { date: d.date, type: d.type, low: d.low, upMax: d.upMax, hUpMax: d.hUpMax, reversal: d.reversal, inversionK: d.inversionK,
    sfcAlong: d.sfc.along, sfcT: d.sfc.T, kabq: d.kabq, driftTruth: truth, errPersistence: pers - truth, errPibal: pib - truth,
    bestPlan: d.best.plan, bestMiss: Math.abs(d.best.x), ...ps };
});

// Fenster des Ausgleichs: Rauschen gegen Höhenauflösung, gemessen am Festflug über alle Tage
const windows = [10, 30, 60, 120, 240].map((w) => {
  const errs = days.map((d) => { const est = inferWinds(observe(flyPibal(d.field, { t0: d.field.profile.t0 }), { seed: 7 }), { window: w });
    return fly((h) => estimateAt(est, h) ?? estimateAt(est, est[est.length - 1].h), FIXED) - fly(d.windAt, FIXED); });
  const e0 = inferWinds(flyPibal(days[0].field, { t0: days[0].field.profile.t0 }), { window: w });
  return { window: w, resolution: e0[Math.floor(e0.length / 2)].resolution, sigmaU: e0[Math.floor(e0.length / 2)].sigmaU, rmsDriftError: Math.sqrt(mean(errs.map((v) => v * v))) };
});
const counts = {}; for (const d of days) counts[d.type] = (counts[d.type] || 0) + 1;
const rms = (a) => Math.sqrt(mean(a.map((v) => v * v)));
const top = pairs[0];
const A = top && days.find((d) => d.date === top.a), B = top && days.find((d) => d.date === top.b);
const summary = {
  generated_by: 'tools/box_analysis.js', n: days.length, counts,
  inversion: { medianK: [...days.map((d) => d.inversionK)].sort((a, b) => a - b)[Math.floor(days.length / 2)], shareAbove2K: days.filter((d) => d.inversionK >= 2).length / days.length },
  pibalWindows: windows,
  fixedFlight: { plan: FIXED, rmsErrPersistence: rms(table.map((r) => r.errPersistence)), rmsErrPibal: rms(table.map((r) => r.errPibal)), worstPibal: table.reduce((a, b) => (Math.abs(a.errPibal) > Math.abs(b.errPibal) ? a : b)).date },
  returnTask: { landingRadius: K.flight.landingRadius, horizon: K.flight.horizon,
    solvableWithTruth: table.filter((r) => r.bestMiss <= K.flight.landingRadius).length,
    solvedWithPibalMedian: table.filter((r) => r.pibalMissMedian <= K.flight.landingRadius).length,
    solvedWithPibalP90: table.filter((r) => r.pibalMissP90 <= K.flight.landingRadius).length,
    solvedWithPersistence: table.filter((r) => r.persistenceMiss <= K.flight.landingRadius).length },
  pairs: pairs.slice(0, 12).map((p) => ({ ...p, typeA: days.find((d) => d.date === p.a).type, typeB: days.find((d) => d.date === p.b).type, planA: days.find((d) => d.date === p.a).best, planB: days.find((d) => d.date === p.b).best })), pairCount: pairs.length,
  chosen: top && { ...top, distinguishable: firstDistinguishable(A, B),
    a: table.find((r) => r.date === top.a), b: table.find((r) => r.date === top.b),
    profileA: [10, 50, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1200, 1400].map((h) => [h, +A.windAt(h).toFixed(2), +B.windAt(h).toFixed(2)]) },
};
writeFileSync(OUT + 'box.json', JSON.stringify({ summary, table }, null, 1));
const f = (v, n = 1) => (v == null ? '–' : v.toFixed(n));
let md = `# Die Box in ${days.length} Oktobermorgen (13 UTC = 07:00 MDT, Balloon Fiesta Park)\n\nErzeugt von \`node tools/box_analysis.js\`. Wind: HRRR-Analyse (Modell, keine Messung). KABQ: gemessen (ISD, 12:5x UTC).\nVorzeichen: + = nach Norden (talauf), − = nach Süden. Höhen über Grund.\n\n`;
md += `| Datum | Typ | unten 20–150 m | max. oben (Höhe) | Umkehr ab | Inversion K | Boden (Analyse) | KABQ gemessen | Abdrift Festflug m | Fehler Bodenwind m | Fehler Pilotballon m | Rückkehr optimal m | mit Pilotballon Median / P90 m | mit Bodenwind m |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
for (const r of table) md += `| ${r.date} | ${r.type} | ${f(r.low)} | ${f(r.upMax)} (${r.hUpMax}) | ${r.reversal ?? '–'} | ${f(r.inversionK)} | ${f(r.sfcAlong)} | ${r.kabq ? `${r.kabq.dir ?? 'still'}°/${f(r.kabq.speed)}` : '–'} | ${f(r.driftTruth, 0)} | ${f(r.errPersistence, 0)} | ${f(r.errPibal, 0)} | ${f(r.bestMiss, 0)} | ${f(r.pibalMissMedian, 0)} / ${f(r.pibalMissP90, 0)} | ${f(r.persistenceMiss, 0)} |\n`;
writeFileSync(OUT + 'box.md', md);
console.log(JSON.stringify(summary, null, 1));
