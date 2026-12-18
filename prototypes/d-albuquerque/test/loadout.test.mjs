import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
for(const m of ['state','physics/constants','physics/atmosphere','physics/balloon'])require('../../../src/'+m);
for(const m of ['wind','tuning','level','sim','paper','loadout'])require('../game/'+m);
const {sim:S,level:L,loadout}=HB.abq;
for(const level of [L,{...L,passengers:1,sandbagKg:11,emptyMass:310}]) {
  const g=S.create(level,11);
  let prev=0;
  for(let n=1;n<=g.capacity;n++) {
    assert(S.setLoad(g,n));
    const a=loadout.measure(g);
    assert.equal(a.mass,a.dry+a.people+a.ballast);
    assert.equal(a.ballast,n*level.sandbagKg);
    assert(a.inside>prev);
    assert(a.inside+273.15>g.st.balloon.innerTemp);
    prev=a.inside;
    console.log(a.mass,'kg',a.inside.toFixed(1),'°C');
  }
  assert(!S.setLoad(g,0));
  assert(!S.setLoad(g,g.capacity+1));
  S.launch(g);
  assert(!S.setLoad(g,1));
  for(let n=0;n<g.capacity;n++){
    const before=loadout.measure(g),state={...g.st.balloon};
    assert(S.dropSandbag(g));
    const after=loadout.measure(g);
    assert.equal(before.mass-after.mass,level.sandbagKg);
    assert.equal(before.ballast-after.ballast,level.sandbagKg);
    assert.deepEqual(g.st.balloon,state);
  }
  assert(!S.dropSandbag(g));
}
