// node prototypes/d-albuquerque/test/feel.test.js
const assert = require('node:assert/strict');
const path = require('node:path');
for(const f of ['../../../src/state','../../../src/physics/constants','../../../src/physics/atmosphere','../../../src/physics/balloon',
  '../game/wind','../game/tuning','../game/level','../game/sim','../game/autopilot']) require(path.resolve(__dirname,f));
const { level, sim:S, tuning:T }=globalThis.HB.abq;
const game = () => S.create(level,17);
const advance = (g,n) => { for(let i=0;i<n;i++) S.frame(g,1/60); };
{
  const g=game();
  advance(g,60);
  assert.ok(Object.keys(g.known).length);
  S.launch(g);
  const old=JSON.stringify(g), last=S.forecast(g).at(-1);
  assert.equal(JSON.stringify(g),old,'Vorschau verändert den Flug');
  advance(g,Math.round(T.preview.seconds*60));
  assert.ok(Math.abs(g.st.balloon.x-last.x)<0.2 && Math.abs(g.st.balloon.altitude-last.alt)<0.2);
  assert.ok(g.tookOff);
  const vy=g.st.balloon.vy, lift=g.st.derived.netKg;
  assert.ok(S.dropSandbag(g));
  assert.ok(Math.abs(g.st.derived.netKg-lift-level.sandbagKg)<1e-6);
  assert.equal(g.st.balloon.vy,vy,'Masse ändert sich sofort, Geschwindigkeit nicht');
  while(g.sandbags) S.dropSandbag(g);
  assert.equal(S.dropSandbag(g),false);
  assert.equal(g.drops.length,level.sandbags);
}
