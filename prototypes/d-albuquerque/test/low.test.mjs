// Dieselben Tasten und dieselbe Luft wie beim Spiel. Die Zeiten sind keine
// gespeicherte Lösung im Spiel, sondern Stichproben auf beiden Seiten des Feldes.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createWindField } from '../../../wind/index.js';
const require=createRequire(import.meta.url);
for(const name of ['state','physics/constants','physics/atmosphere','physics/balloon'])require('../../../src/'+name);
for(const name of ['wind','tuning','level','sim','low','replay'])require('../game/'+name);
const {sim:S,low:L,tune:T,replay:Replay}=HB.abq;
const cases=[['salt',4,10,26],['skim',32,23,6],['rescue',16,6,.25]];
for(const [id,,at] of cases)assert.ok(L.trace(id,at).result.success,'Quellseite '+id);
const field=createWindField(require('../../../wind/profiles/albuquerque.json'));
HB.abq.createWindField=()=>({real:true,wind:(x,h,t)=>field.wind(x,h,T.wind.hour*3600+t)});
for(const [id,short,hit,long] of cases) {
  const d=T.low.flights[id];
  assert.ok(-L.trace(id,short).result.x<d.near);
  assert.ok(-L.trace(id,long).result.x>d.far);
  const idle=L.trace(id);
  assert.ok(!idle.result.success);
  if(d.bank){
    assert.equal(idle.result.reason,'bank');
    const end=idle.points.at(-1),level=L.create(id).L;
    assert.ok(Math.abs(S.terrain(level,end.x)-end.alt)<.002);
  }
  const preview=L.trace(id,hit);
  assert.ok(preview.result.success);
  assert.equal(preview.at,hit);
  for(const fps of [20,30,60,120,144]) {
    const g=L.create(id),tape=Replay.create();
    L.advance(g,10);
    assert.equal(g.simT,0);
    assert.equal(g.pibals.length,0);
    L.start(g,hit);
    while(!g.result && g.simT<100){
      L.advance(g,1/fps);
      Replay.record(tape,g);g.events.length=0;
      if(g.low.when!=null)assert.ok(!L.act(g));
    }
    assert.deepEqual(g.result,preview.result);
    assert.deepEqual(g.low.samples,preview.points);
    assert.equal(g.st.balloon.altitude,0);
    assert.ok(tape.finished);
    const end=Replay.play(tape);
    end.at=end.end;
    assert.equal(Replay.sample(end,g).st.balloon.x,g.result.x);
    const baseline=JSON.stringify(g);
    const review=L.experiment(g);L.move(review,short);
    assert.ok(!review.preview.result.success);
    assert.deepEqual(review.original.points,preview.points);
    assert.equal(baseline,JSON.stringify(g));
    assert.equal(g.drops.length,id==='rescue'?1:0);
  }
  // Zeitplan im Flug ändern, ohne das bisherige Manöver umzuschreiben.
  const g=L.create(id);L.start(g,long);
  L.advance(g,.08);
  const plan=L.experiment(g);
  assert.ok(plan.live && plan.min>=g.simT-1e-8);
  L.move(plan,hit);L.setTime(g,plan.at);
  while(!g.result && g.simT<100)L.advance(g,1/30);
  assert.deepEqual(g.result,plan.preview.result);
  for(let t=0;t<idle.duration;t+=.75){
    const f=L.trace(id,t);
    assert.ok(f.result && -f.result.x<d.width && f.result.x<=0);
    assert.equal(f.result.success,f.result.home && (!d.limit || f.peak<=d.limit));
  }
  console.log(id,preview.duration.toFixed(2)+' s',(-preview.result.x).toFixed(2)+' m');
}
// Eine harte Bodenberührung darf sich nicht nach sieben Sekunden in eine
// sanfte Landung verwandeln, auch nicht bei eingeschaltetem Brenner.
const g=S.create(HB.abq.level);
S.launch(g);g.tookOff=true;g.ctl.burner=true;
Object.assign(g.st.balloon,{altitude:.01,vy:-5,onGround:false});
S.frame(g,.04);assert.equal(g.result.reason,'impact');
const x=g.st.balloon.x;
for(let i=0;i<100;i++)S.frame(g,.04);
assert.equal(g.st.balloon.x,x);
assert.ok(!g.result.home && !g.result.success && !g.result.soft);
console.log('Drei Nahflüge, fünf Bildraten, Plan, Wiederholung und Aufprall geprüft.');
