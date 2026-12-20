import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
for(const name of ['state','physics/constants','physics/atmosphere','physics/balloon'])require('../../../src/'+name);
for(const name of ['wind','tuning','level','sim','low','hover'])require('../game/'+name);
const {sim:S,low:L,hover:H}=HB.abq;
for(const [times,reason] of [[[],'landed'],[[2,7],'ceiling'],[[21,47],'landed'],[[18,39],'time'],[[20,35],'time']]){
  const expected=L.trace('hover',times);
  assert.equal(expected.result.reason,reason);
  for(const fps of [20,30,60,144]){
    const g=L.create('hover');
    L.start(g,times);
    assert.ok(!L.act(g));
    while(!g.result && g.simT<80)L.advance(g,1/fps);
    assert.deepEqual(g.result,expected.result);
    assert.deepEqual(g.low.samples,expected.points);
    assert.equal(g.result.success,reason==='time');
    if(g.result.success){
      assert.equal(g.result.air,60);
      assert.ok(g.st.balloon.altitude>0 && g.st.balloon.maxAltitude<3);
      assert.equal(g.result.pulses,3);
    }
  }
}
const g=L.create('hover');
L.start(g,[20,52]);
L.advance(g,12);
const plan=L.experiment(g);assert.equal(plan.index,1);
L.move(plan,35);assert.ok(plan.preview.result.success);
L.setTime(g,plan.times);L.advance(g,25);
assert.deepEqual(g.result,plan.preview.result);
const e=L.experiment(g);H.switchTo(e,0);L.move(e,5);H.switchTo(e,1);L.move(e,8);
assert.equal(e.preview.result.reason,'ceiling');
assert.equal(g.result.reason,'time');
console.log('Schwebeflug · zwei unabhängige Brennerzeiten, Höhenlimit, frühe Landung und volle Minute bestanden.');
