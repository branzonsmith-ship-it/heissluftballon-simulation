import {createWindField} from '../../../wind/index.js';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
for(const name of ['state','physics/constants','physics/atmosphere','physics/balloon'])require('../../../src/'+name);
for(const name of ['wind','tuning','level','sim','trim','regions'])require('../game/'+name);
const {sim:S,trim:R,tune:T}=HB.abq;
const {morning}=HB.abq.regions;
const standard=JSON.parse(fs.readFileSync(new URL('../../../wind/profiles/albuquerque.json',import.meta.url),'utf8'));
HB.abq.createWindField=p=>{const field=createWindField(p===HB.abq.level.windProfile?standard:p);return {wind:(x,h,t)=>field.wind(x,h,T.wind.hour*3600+t)}};
function trial(index,up,fps) {
 const L=morning(index),g=S.create(L,7),r=R.create(),b=g.st.balloon;
 for(let i=0;i<fps*7;i++)S.frame(g,1/fps);
 const desc=169, land=107;
 S.launch(g);
 for(let i=0;i<fps*104&&!g.result;i++) {
   if(!g.marker && !b.onGround && b.x<-176 && S.impact(g).x<L.target.x+3){S.dropMarker(g);}
   if(g.marker?.landed && r.target===55){R.set(r,up,g.phaseT);}
   if(b.x>desc && b.vx>0 && r.target===up){R.set(r,18,g.phaseT);}
   if(r.target===18 && b.x<land && b.vx<0){R.set(r,-4,g.phaseT);}
   if(r.target===-4 && b.vy<-.95 && g.sandbags===3){S.dropSandbag(g);}
   Object.assign(g.ctl,R.control(r,b.altitude,b.vy,g.phaseT,L.timeScale));
   if(g.phaseT<T.start.impulse)g.ctl.burner=true;
   S.frame(g,1/fps);g.events.length=0;
 }
 return {result:g.result,seconds:g.simT/L.timeScale,x:b.x};
}
// Gleiches Timing im Anflug. Nur die gewählte Rückfahrhöhe unterscheidet sich.
for(const [i,h] of [[0,196],[1,265],[2,125]])for(const fps of [25,60]) {
  const {result,seconds}=trial(i,h,fps);
  console.log(T.mornings[i].label,h+' m',fps+' Hz',seconds.toFixed(1)+' s',result?.success);
  assert(result?.success && seconds>=60 && seconds<=90);
  if(i) {
    const old=trial(i,196,fps);
    assert(!old.result?.success && old.x<-500);
  }
}
