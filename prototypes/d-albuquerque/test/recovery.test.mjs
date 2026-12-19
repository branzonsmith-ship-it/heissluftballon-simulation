import assert from 'node:assert/strict';
for(const name of ['state','physics/constants','physics/atmosphere','physics/balloon'])await import('../../../src/'+name+'.js');
for(const name of ['wind','tuning','level','sim'])await import('../game/'+name+'.js');
const {sim:S,level}=HB.abq;
const g=S.create(level,7);
assert.equal(S.recovery(g),null);
S.launch(g);
const b=g.st.balloon;
Object.assign(b,{onGround:false,altitude:176,innerTemp:328.35,vy:-1.6});
HB.physics.balloon.computeDerived(g.st,0);
const before=structuredClone(g.st);
// Der Höhenmesser darf weder die Sonde auslesen noch eine unbekannte
// Windschicht abfragen. Die Eingaben und das Flugmodell bleiben unberührt.
const run=()=>S.recovery({phase:g.phase,st:g.st,get wind(){throw Error('Windzugriff');}});
const mark=run();
assert(mark && !mark.ground && mark.loss>0 && mark.height<b.altitude);
assert.deepEqual(before,g.st);
assert.equal(g.drops.length,0);
assert.equal(b.vy,-1.6);
// Dieselbe Ausgangslage noch einmal mit einem Sack weniger.
S.dropSandbag(g);
assert.equal(b.vy,before.balloon.vy);
assert.equal(b.altitude,before.balloon.altitude);
const lighter=run();
assert(lighter.height>mark.height);
console.log('Tiefpunkt bei voller Flamme',mark.height.toFixed(2),'m, ein Sack weniger',lighter.height.toFixed(2),'m');
for(const [altitude,speed,temp] of [[176,-1.6,328.35],[145,-1.9,329.05],[5,-3,322],[1,-.8,341],[58,-2.05,330]]) {
  for(const bags of [1,2,3]) {
    const ref=S.create({...level,sandbags:bags},7);
    S.launch(ref);
    const r=ref.st.balloon;
    Object.assign(r,{onGround:false,altitude,innerTemp:temp,vy:speed});
    const estimate=S.recovery(ref);
    ref.ctl.burner=true;
    ref.tookOff=true;
    let low=altitude;
    for(let i=0;i<7200 && r.vy<0;i++){
      S.frame(ref,S.DT/level.timeScale);
      low=Math.min(low,r.altitude);
    }
    assert.equal(estimate.height,low);
    assert.equal(estimate.ground,r.onGround);
    assert.equal(estimate.ground,low===0);
    assert.equal(estimate.loss,altitude-low);
  }
}
b.vy=.02;
assert.equal(run(),null);
console.log('Sinkweg stimmt bei 15 Anflügen bis auf den Physikschritt mit dem Flug überein.');
