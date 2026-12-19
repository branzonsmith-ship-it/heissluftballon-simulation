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
function trial(index,up,fps,descent,brake=false) {
 const L=morning(index),g=S.create(L,L.seed??7),r=R.create(),b=g.st.balloon;
 for(let i=0;i<fps*7;i++)S.frame(g,1/fps);
 const desc=descent??169, land=107;
 let caught=false;
 S.launch(g);
 for(let i=0;i<fps*104&&!g.result;i++) {
   if(!g.marker && !b.onGround && b.x<-176 && S.impact(g).x<L.target.x+3){S.dropMarker(g);}
   if((L.analysis?g.marker:g.marker?.landed) && r.target===55){R.set(r,up,g.phaseT);}
   if(b.x>desc && b.vx>0 && r.target===up && g.returning){R.set(r,L.analysis?-4:18,g.phaseT);}
   if(brake && !caught && r.target===-4 && b.altitude<100 && b.vy<-1 && S.recovery(g)?.height<=10) {
     R.set(r,18,g.phaseT);caught=true;
   }
   if(r.target===18 && (brake?b.altitude<24 && b.vy>-.6:b.x<land && b.vx<0)){R.set(r,-4,g.phaseT);}
   if((!brake || caught) && r.target===-4 && b.vy<-.95 && g.sandbags===3){S.dropSandbag(g);}
   Object.assign(g.ctl,R.control(r,b.altitude,b.vy,g.phaseT,L.timeScale));
   if(g.phaseT<T.start.impulse)g.ctl.burner=true;
   S.frame(g,1/fps);g.events.length=0;
 }
 return {result:g.result,seconds:g.simT/L.timeScale,x:b.x};
}
// Im Archiv unterscheiden sich zwei Aufstiege über demselben X.
// Beide Versuche verwenden nur die verfügbaren Höhenstufen und einen Sack.
for(const [date,high,descent,lo,hi] of [
  ['2023-10-17',265,-105,180,200],['2024-10-13',335,0,240,270],
]) {
 const i=T.mornings.findIndex(m=>m.date===date);
 const L=morning(i),g=S.create(L,L.seed);
 assert.equal(L.analysis,date);
 assert.equal(L.target,HB.abq.level.target);
 assert.equal(L.field,HB.abq.level.field);
 assert.equal(L.windProfile.t0,7);
 assert.equal(g.st.params.groundTemp,T.mornings[i].temp);
 assert.equal(S.reversal(g),null);
 assert(S.windAt(g,0,lo)<0 && S.windAt(g,0,hi)>0);
 for(let n=0;n<60*8;n++)S.frame(g,1/60);
 const turn=S.reversal(g);
 assert(turn && turn.below.u<0 && turn.above.u>0);
 assert(turn.below.to<=hi && turn.above.from>=lo);
 for(const fps of [25,30,60,120]) {
   const {result,seconds,x}=trial(i,high,fps,descent);
   console.log(date,high+' m',fps+' Hz',seconds.toFixed(1)+' s',x.toFixed(1)+' m',result?.success);
   assert(result?.success && result.markerHit && seconds>=60 && seconds<=90);
   const soft=trial(i,high,fps,descent,true);
   assert(soft.result?.success && soft.result.soft && soft.seconds<=90);
   assert(soft.result.speed<result.speed && soft.result.sandbagsLeft===result.sandbagsLeft);
 }
 assert(!trial(i,196,25,descent).result?.success);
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

// Unabhängig von der Dauer der Erkundung gibt es nur eine Begegnung, nur auf Morgen II.
// Bewusst auf Flughöhe bleiben. Auch bei null Abstand bleibt die Steuerung erhalten.
for(const i of [0,2,3,4])assert.equal(S.create(morning(i)).plane,null);
let reference;
for(const wait of [0,7,48,120]) {
  const g=S.create(morning(1)),r=R.create(),b=g.st.balloon;
  for(let n=0;n<wait*25;n++)S.frame(g,.04);
  assert.equal(g.simT,0);assert.equal(g.plane.x,g.plane.time*g.L.timeScale*g.plane.speed);
  R.set(r,g.plane.alt,0,false);S.launch(g);
  let warned,passes=0,passed;
  for(let n=0;n<35*25;n++) {
    Object.assign(g.ctl,R.control(r,b.altitude,b.vy,g.phaseT,g.L.timeScale));
    if(g.phaseT<T.start.impulse)g.ctl.burner=true;
    S.frame(g,.04);
    if(g.plane.warning)warned??=g.phaseT;
    if(g.events.some(e=>e.type==='pass')){passes++;passed=g.phaseT;}
    g.events.length=0;
  }
  assert.equal(passes,1);assert(passed-warned>7);
  assert.equal(g.phase,'fly');assert(g.plane.gap<g.plane.clearance);
  reference??=passed;
  assert.equal(passed,reference);
  console.log('Querung nach',wait,'s Vorbereitung, Vorlauf',(passed-warned).toFixed(2),'s, Abstand',g.plane.gap.toFixed(2),'m');
}

// Einen Frühwurf korrigieren, ohne Flug oder Wind zu wechseln. Die letzte Zahl
// prüft den Abstand zwischen der ringförmigen Vorschau und dem wirklichen Wurf.
for(const fps of [20,30,60,120])for(const index of [0,1,2,3,4]) {
  const g=S.create(morning(index)),b=g.st.balloon,r=R.create();
  S.launch(g);
  let miss=false,projected;
  for(let n=0;n<fps*30 && !S.hit(g);n++) {
    if(g.phaseT>4 && !g.marker) {
      assert(S.dropMarker(g));assert(!S.dropMarker(g));assert(!S.needsMarker(g));
    }
    if(g.marker?.landed && S.needsMarker(g)) {
      miss=true;
      const aim=S.impact(g);
      if(aim.hit) {projected=aim.x;assert(S.dropMarker(g));}
    }
    Object.assign(g.ctl,R.control(r,b.altitude,b.vy,g.phaseT,g.L.timeScale));
    if(g.phaseT<T.start.impulse)g.ctl.burner=true;
    S.frame(g,1/fps);
  }
  assert(miss && S.hit(g) && !S.dropMarker(g) && g.attempts===2);
  assert(Math.abs(g.marker.x-projected)<.15);
}
console.log('Fehlwurf, zweiter Wurf und Treffer für alle fünf Morgen bei vier Bildraten');
