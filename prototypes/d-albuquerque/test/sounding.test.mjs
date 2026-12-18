// Ortsmessungen statt Abfrage des Feldes bei Schichtmitte.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
for(const m of ['state','physics/constants','physics/atmosphere','physics/balloon'])require('../../../src/'+m);
for(const m of ['wind','tuning','level','sim'])require('../game/'+m);
const {sim:S,tune:T,level:L}=HB.abq;
function model(wind) {
  const g=S.create({...L,timeScale:1},7);
  g.wind={wind};
  S.releasePibal(g);
  return g;
}
function run(g,t) {
  for(let i=0;i<Math.round(t*60);i++)S.frame(g,1/60);
}
const g=model((x,h)=>({u:h<8?-9:h<25?-1:h<50?.22:4,w:1}));
const start=JSON.stringify(g.st);
run(g,2.7);
assert.equal(g.latest,undefined,'Keine Messung vor Durchstieg');
run(g,.1);
const a=g.latest;
assert.equal(a.from,T.world.pilotBase);
assert.equal(a.to,S.BAND);
assert.equal(a.probe,1);
assert(Math.abs(a.dt-(25-3)/8)<1e-8);
assert(Math.abs(a.u-(-9*5-17)/22)<.03,'Zeitmittel bei Scherung');
assert.equal(g.known[0],a.dx/a.dt);
assert(!S.reversal(g));
run(g,3.2);
assert(!S.reversal(g),'Fast windstill ist noch keine Umkehr');
run(g,3.2);
assert.deepEqual(S.reversal(g),{below:a,above:g.observations[2]});
assert(Math.abs(g.known[2]-4)<1e-8);
g.wind.wind=()=>({u:2,w:1});
assert(S.releasePibal(g));
run(g,3);
assert.equal(g.observations[0].probe,2);
assert(Math.abs(g.known[0]-2)<1e-8);
assert.equal(JSON.stringify(g.st),start,'Aufrüsten lässt Flugphysik in Ruhe');
const down=model(()=>({u:-2,w:-10}));
run(down,2);
assert.equal(down.latest,undefined);
console.log('Pilotballon · Drift, Vertikalwind, Schichtgrenzen, Wiederholung und Umkehr OK');
