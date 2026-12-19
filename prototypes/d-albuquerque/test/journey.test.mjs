// Vorab festgelegte Flüge mit denselben Wetterfeldern wie im Browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createWindField } from '../../../wind/index.js';
const require = createRequire(import.meta.url);
for (const name of ['state','physics/constants','physics/atmosphere','physics/balloon']) require('../../../src/' + name);
for (const name of ['wind','tuning','level','sim','trim','regions']) require('../game/' + name);
const {sim:S,trim:R,tune:T,regions}=HB.abq;
const ids=Object.keys(T.itinerary);
HB.abq.profiles=Object.fromEntries(ids.map(id=>[id,JSON.parse(readFileSync(new URL('../../../wind/profiles/'+id+'.json',import.meta.url)))]));
HB.abq.createWindField=p=>{
  const field=createWindField(p);
  return {real:true,wind:(x,h,t)=>field.wind(x,h,p.t0*3600+t)};
};
function flight(id,fps,load,reaction) {
  const L=regions.leg(id), tr=R.create(L), g=S.create(L,17), b=g.st.balloon;
  let delay=0, pending='', actions=[];
  S.setLoad(g,load); S.launch(g);
  for(let i=0;i<fps*105 && !g.result;i++) {
    const aim=L.target && !g.marker && !b.onGround && Math.abs(b.x-L.target.x)<L.marker.sight ? S.impact(g) : null;
    const coast=id==='coast';
    const cue=[
      ()=>(coast?aim?.hit:b.altitude>=34) && (coast?'marker':'burn'),
      ()=>b.x>=(coast?635:674) && 'vent',
      ()=>(coast?b.x>=1194:b.x<=573 && b.vx<0) && 'vent',
      ()=>b.vy<=-.95 && 'bag',
    ][actions.length]?.();
    if(!pending && cue) {
      pending=cue;
      delay=cue==='bag' ? .32 : reaction;
    }
    if(pending && (delay-=1/fps)<=0) {
      actions.push(pending);
      if(pending==='marker')S.dropMarker(g);
      else if(pending==='bag')S.dropSandbag(g);
      else R.set(tr,pending==='burn'?335:actions.length===2?18:-4,g.phaseT);
      pending='';
    }
    if(!L.target)assert.equal(S.dropMarker(g),false);
    Object.assign(g.ctl,R.control(tr,b.altitude,b.vy,g.phaseT,L.timeScale));
    if(g.phaseT<T.start.impulse)g.ctl.burner=true;
    S.frame(g,1/fps);g.events.length=0;
  }
  const time=Math.round(g.simT/L.timeScale);
  console.log(id,fps,load,reaction,actions.join(' '),time,Math.round(b.x),g.result?.speed?.toFixed(2),g.result?.success);
  assert(g.result?.success);
  assert.deepEqual(actions,[L.target?'marker':'burn','vent','vent','bag']);
  assert(time>=60 && time<=90);
}
for(const id of ids)for(const fps of [20,60])for(const load of [1,3])for(const reaction of [.4,1.1])flight(id,fps,load,reaction);

// Einen Küstenanflug ganz überfahren. Mit der höchsten gemessenen Strömung
// zurück, Marker abwerfen, dann erneut im Seewind zum Landefeld.
for(const fps of [25,60]) {
  const L=regions.leg('coast'),tr=R.create(L),g=S.create(L),b=g.st.balloon;
  let stage=0;
  S.launch(g);
  for(let n=0;n<fps*220 && !g.result;n++) {
    if(stage===0 && b.x>550) {
      assert(S.reversal(g)?.above.from>=375);
      for(let j=0;j<5;j++)R.choose(tr,1,g.phaseT);
      assert.equal(tr.target,450);
      stage++;
    } else if(stage===1 && b.vx<0 && b.x<460 && Math.abs(S.impact(g).x-L.target.x)<10) {
      assert(S.dropMarker(g));R.set(tr,55,g.phaseT);stage++;
    } else if(stage===2 && b.x>635 && b.vx>0) {
      assert(S.hit(g));R.choose(tr,-1,g.phaseT);stage++;
    } else if(stage===3 && b.x>=1194) {
      R.choose(tr,-1,g.phaseT);stage++;
    } else if(stage===4 && b.vy<=-.95) {
      S.dropSandbag(g);stage++;
    }
    Object.assign(g.ctl,R.control(tr,b.altitude,b.vy,g.phaseT,L.timeScale));
    if(g.phaseT<T.start.impulse)g.ctl.burner=true;
    S.frame(g,1/fps);g.events.length=0;
  }
  console.log('Zweiter Anflug',fps,stage,g.simT/g.L.timeScale,b.x,g.result?.success);
  assert(g.result?.success);
}
