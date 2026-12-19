// Ein Standversuch. Die Modelluhr läuft ab dem ersten Heizstoß.
// Die Massenangabe in 07 enthält bereits beide Flaschen.
(function(HB){
 'use strict';
 const K=TakeSettings,L=HB.abq.level,T=HB.abq.tune,B=HB.physics.balloon;
 function params(count){
   if(!Number.isInteger(count)||count<0||count>K.standardTanks)throw RangeError('Flaschenzahl');
   return {volume:L.volume,passengers:L.passengers,groundTemp:L.groundTemp,
     emptyMass:L.emptyMass+L.sandbags*L.sandbagKg-(K.standardTanks-count)*K.tankKg};
 }
 function create(count,weather){
   if(!count)throw RangeError('Eine Flasche fehlt');
   const state=HB.state.createState({params:params(count),balloon:{innerTemp:273.15+K.startTemp}});
   B.computeDerived(state,0);
   const b=state.balloon,dt=T.clock.step;
   let remaining=0,ticks=0,strokes=0,acc=0,done=false;
   function fire(){
     if(remaining||done)return false;
     remaining=Math.round(K.burnSeconds/dt);strokes++;return true;
   }
   function tick(realSeconds){
     if(!strokes||done)return;
     acc+=realSeconds*K.rate;
     while(acc+1e-10>=dt&&!done){
       const u=weather.wind(b.x,b.altitude,T.wind.hour*3600+ticks*dt).u;
       state.params.windLayers=[{from:-1e4,to:null,speed:u}];
       state.controls.burner=remaining>0;
       B.step(state,dt,0);
       if(remaining)remaining--;
       ticks++;acc-=dt;
       // Schnitt am Bildrand oder beim Landen. Keine Korrektur der Bahn.
       done=b.altitude>=K.endHeight||Math.abs(b.x)>=K.endDrift||
         state.events.some(e=>e.type==='touchdown');
     }
   }
   function read(){
     return {mass:state.derived.mass,lift:state.derived.liftKg,ground:state.derived.forces.ground/HB.physics.constants.G,
       temperature:b.innerTemp-273.15,x:b.x,h:b.altitude,vy:b.vy,wind:state.derived.wind,
       time:ticks*dt,strokes,burning:remaining>0&&!done,done};
   }
   return {fire,tick,read};
 }
 globalThis.Launch={create,mass:n=>B.totalMass(params(n))};
})(globalThis.HB);
