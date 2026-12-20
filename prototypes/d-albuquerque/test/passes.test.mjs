// Fahrten mit der Höhenhilfe, ohne Eingriff in die Bewegung des Korbs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createWindField } from '../../../wind/index.js';
const require=createRequire(import.meta.url);
for(const n of ['state','physics/constants','physics/atmosphere','physics/balloon'])require('../../../src/'+n);
for(const n of ['wind','tuning','level','sim','regions','trim','score'])require('../game/'+n);
const {sim:S,tune:T,trim:Tr,regions:R,score}=HB.abq;
HB.abq.createWindField=p=>{
  const field=createWindField(p);
  return {real:true,wind:(x,h,t)=>field.wind(x,h,7*3600+t)};
};

function cross(id,fps,climb,altitude,land,mark=true) {
  const L=R.leg(id),g=S.create(L),b=g.st.balloon,tr=Tr.create(L);
  let fire=T.start.impulse,t=0,up=false,down=false,marked=false,crests=0;
  S.launch(g);
  while(t<215 && !g.result){
    const dt=S.flightTime(t+1/fps)-S.flightTime(t);
    t+=1/fps;
    if(!up && b.x>=climb){Tr.set(tr,altitude,g.phaseT);up=true;}
    if(mark && L.target && !marked && b.x>=260){S.dropMarker(g);marked=true;}
    if(!down && b.x>=land){Tr.set(tr,T.trim.land,g.phaseT);down=true;}
    const ctl=Tr.control(tr,b.altitude,b.vy,g.phaseT,L.timeScale);
    g.ctl.burner=fire>0 || ctl.burner;g.ctl.vent=fire<=0 && ctl.vent;
    fire-=dt;S.frame(g,dt);
    for(const ev of g.events)if(ev.type==='summit'){
      crests++;
      assert.ok(t>55 && b.x>=L.crest && b.altitude>=L.cloudBase && S.hit(g));
      assert.ok(score.evening(g)>=0 && score.evening(g)<1/fps);
    }
    if(id==='tibet' && t<50)assert.ok(g.summitAt==null);
    g.events.length=0;
    if(g.summitAt!=null && g.simT-g.summitAt>430) {
      assert.equal(crests,1);
      assert.ok(b.x>L.world.x1 && !g.result);
      break;
    }
  }
  return g;
}
for(const fps of [20,30,60,120]){
  for(const [id,climb,height,land] of [['tuebingen',0,55,217],['bhutan',16,125,430]]){
    const g=cross(id,fps,climb,height,land);
    assert.ok(g.result?.home && g.result.success,id+' '+fps+' '+JSON.stringify(g.result));
  }
  const trip=cross('tibet',fps,341,565,Infinity);
  assert.ok(trip.summitAt>0 && trip.phase==='fly' && S.hit(trip));
}
for(const [id,x,h] of [['bhutan',0,55],['tibet',0,55]]){
  const g=cross(id,30,x,h,Infinity);
  assert.equal(g.result.reason,'ridge');
  assert.ok(!g.result.success);
}
const miss=cross('tibet',30,341,565,Infinity,false);
assert.equal(miss.result.reason,'missed');assert.ok(!miss.result.success);
console.log('Waldwiese, Lichtung und beide Pässe bei vier Bildraten, Gratberührung, Fehlwurf und Weiterflug geprüft.');
