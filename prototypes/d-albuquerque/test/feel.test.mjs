// node prototypes/d-albuquerque/test/feel.test.mjs
// Getrennte Prüfungen für Vorhersage, Ballast, Reaktion und vollständige Flüge.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createWindField } from '../../../wind/index.js';
const require = createRequire(import.meta.url);
for (const name of ['state','physics/constants','physics/atmosphere','physics/balloon']) require('../../../src/' + name);
for (const name of ['wind','tuning','level','sim','trim','replay']) require('../game/' + name);
const { sim: S, trim: Tr, replay: R, level: L, tune: T } = globalThis.HB.abq;
const field = createWindField(JSON.parse(readFileSync(new URL('../../../wind/profiles/albuquerque.json', import.meta.url))));
const fallback = HB.abq.createWindField;
const real = () => ({ wind: (x,h,t) => field.wind(x,h,T.wind.hour * 3600 + t) });
const tick = (g, fps) => { S.frame(g, 1 / fps); g.events.length = 0; };

// Drei- bis vierfache Zeitlupe am Anfang. Der Übergang verzögert den
// Verlauf anschließend bei allen Bildraten um denselben konstanten Betrag.
for(const fps of [20,30,60,120]) {
  const g=S.create(L);S.launch(g);
  for(let n=0;n<fps*5;n++) {
    g.ctl.burner=g.phaseT<T.start.impulse;
    S.frame(g,S.flightTime((n+1)/fps)-S.flightTime(n/fps));
    if(n===0)assert(g.ctl.burner && !g.tookOff);
    if(n+1===fps*2)assert(g.tookOff && g.st.balloon.altitude<1);
    if(n+1===fps*3)assert(g.st.balloon.altitude>1 && g.st.balloon.altitude<7);
  }
  assert(Math.abs(g.phaseT-3.5)<1e-6);
}

function physics() {
  const g = S.create(L, 3), b = g.st.balloon;
  S.launch(g); g.ctl.burner = true;
  tick(g, 60);
  assert(b.onGround, 'Brenner erzeugt keinen Sprung');
  for (let i = 0; i < 80; i++) tick(g, 60);
  assert(!b.onGround);
  g.ctl.burner = false;
  const before = JSON.stringify(g), path = S.forecast(g);
  assert.equal(JSON.stringify(g), before, 'Prognose muss rein sein');
  const end = path.at(-1), vy = b.vy;
  for (let i = 0; i < Math.round(60 * T.forecast.seconds); i++) tick(g, 60);
  assert(b.vy > vy, 'Steigt nach Brennschluss weiter');
  assert(Math.hypot(b.x - end.x, b.altitude - end.alt) < 1, 'Freiflug auf einen Meter genau');
  const net = g.st.derived.netKg, snap = { ...b };
  assert(S.dropSandbag(g));
  assert.deepEqual(b, snap);
  assert(Math.abs(g.st.derived.netKg - net - L.sandbagKg) < 1e-6);
  for (let i = 1; i < L.sandbags; i++) assert(S.dropSandbag(g));
  assert(!S.dropSandbag(g));
  const impact = S.impact(g);
  assert(S.dropMarker(g)); assert(!S.dropMarker(g));
  for (let i = 0; i < 300 && !g.marker.landed; i++) tick(g, 60);
  assert(g.marker.landed && Math.abs(impact.x - g.marker.x) < 1);
  for (let i = 0; i < 120; i++) tick(g, 60);
  assert(Object.keys(g.known).length === S.BANDS);
}

// Der Testpilot hat einen eigenen Flugplan. Der Regler kennt keine Ziele.
function flight(fps, reaction, seed, brake = false, bags=L.sandbags) {
  const g = S.create(L, seed), b = g.st.balloon, trim = Tr.create();
  assert(S.setLoad(g,bags));
  assert.equal(g.st.params.emptyMass,L.emptyMass+bags*L.sandbagKg);
  assert(g.st.derived.netKg<0);
  const actions = [], tape = R.create();
  let wait = null, turned = false;
  S.launch(g);
  assert(!S.setLoad(g,1));
  for (let f = 0; f < fps * 100 && !g.result; f++) {
    if (b.vx > 1) turned = true;
    if (wait == null) {
      const ready = [
        () => Math.abs(b.x - L.target.x) < L.marker.sight && S.impact(g).hit,
        () => g.marker.landed,
        () => b.x >= L.descentX,
        () => g.returning && b.vx<0 && b.x <= T.trim.landAt,
      ][actions.length];
      if (ready?.()) wait = Math.round(reaction * fps);
    }
    if (wait != null && --wait <= 0) {
      if (!actions.length) S.dropMarker(g);
      else Tr.set(trim,[null,196,18,-4][actions.length],g.phaseT);
      actions.push(g.phaseT); wait = null;
    }
    Object.assign(g.ctl, Tr.control(trim, b.altitude, b.vy, g.phaseT, L.timeScale));
    if (g.phaseT < T.start.impulse) { g.ctl.burner = true; g.ctl.vent = false; }
    if (brake && actions.length === 4 && b.vy <= -L.trialBrake && !g.drops.length) S.dropSandbag(g);
    S.frame(g, 1/fps);
    assert(Number.isFinite(g.swing.angle) && Math.abs(g.swing.angle)<Math.PI/2);
    R.record(tape, g);
    g.events.length = 0;
  }
  const elapsed = g.simT / L.timeScale;
  console.log(fps, reaction, elapsed.toFixed(1), g.result?.stars, g.result?.reason, g.result?.speed?.toFixed(2), g.result?.points);
  assert(turned && actions.length === 4);
  assert.equal(g.result?.stars, 2);
  assert(elapsed >= 60 && elapsed <= 90);
  assert(tape.finished && tape.frames.at(-1).st.balloon.x === b.x);
  const marker = tape.marks.find(m=>m.label==='marker');
  assert(marker && tape.marks.some(m=>m.label==='wind') && tape.marks.some(m=>m.label==='turn'));
  const player = R.play(tape), saved = JSON.stringify(g);
  player.at = marker.t;
  const drop = R.sample(player,g);
  assert(Number.isFinite(drop.swing.angle));
  assert(!drop.returning && drop.marker && !drop.marker.landed && drop.sandbags===bags);
  R.skip(player,1);
  assert(player.at>marker.t && R.sample(player,g).track.length>drop.track.length);
  R.skip(player,-1);
  assert.deepEqual(R.sample(player,g),drop);
  assert.equal(JSON.stringify(g),saved,'Wiederholung darf den Flug nicht verändern');
  return g.result;
}
for (const wind of [fallback, real]) {
  HB.abq.createWindField = wind;
  physics();
  for(let n=1;n<L.sandbags;n++)assert.equal(flight(30,.8,5,true,n).sandbagsLeft,n-1);
  for (const [fps, reaction, seed] of [[25, 0.3, 5], [30, 0.8, 7], [60, 1.4, 9]]) {
    const unbraked = flight(fps, reaction, seed);
    const braked = flight(fps, reaction, seed, true);
    assert(braked.soft && braked.speed < unbraked.speed);
    assert.equal(braked.sandbagsLeft, L.sandbags - 1);
    assert(braked.points > unbraked.points, 'Eine sanfte Landung lohnt sich trotz verbrauchtem Sack');
  }
}
