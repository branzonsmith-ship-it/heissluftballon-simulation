// Eine Strecke, eine Uhr. Der Zustand läuft durch den Schnitt hindurch.
// Das gemeinsame Modell verarbeitet jeden Stoß im festen Zeitschritt von Prototyp D.
(function(HB){
 'use strict';
 const K=PassSettings,T=HB.abq.tune,L=HB.abq.level,B=HB.physics.balloon;
 const dt=T.clock.step;
 function flight(field){
   const state=HB.state.createState({
     params:{volume:L.volume,passengers:L.passengers,groundTemp:L.groundTemp,
       emptyMass:L.emptyMass+L.sandbags*L.sandbagKg-(TakeSettings.standardTanks-K.tanks)*TakeSettings.tankKg,
       windLayers:[{from:-1e4,to:null,speed:0}]},
     balloon:{innerTemp:273.15+K.temp}
   });
   const b=state.balloon,history=[],commands=[];
   let phase='ready',ticks=0,remaining=0,action='',acc=0,wonAt=null,dirty=true,forecast=0;
   function wind(x,h,t){return field.wind(x,h,T.wind.hour*3600+t).u}
   state.params.windLayers[0].speed=wind(0,0,0);
   B.computeDerived(state,0);
   function press(key){
     if(phase==='ready'&&key==='start')phase='flying';
     else if(phase!=='flying'||(key!=='heat'&&key!=='vent')||remaining)return false;
     remaining=Math.round(K[key]/dt);action=key;
     commands.push({tick:ticks,action,x:b.x,h:b.altitude});dirty=true;
     return true;
   }
   function step(){
     state.params.windLayers[0].speed=wind(b.x,b.altitude,ticks*dt);
     state.controls.burner=remaining>0&&action!=='vent';
     state.controls.vent=remaining>0&&action==='vent';
     state.events.length=0;
     B.step(state,dt,0);
     if(remaining&&!--remaining)action='';
     ticks++;dirty=true;
     if(state.events.some(e=>e.type==='touchdown'))phase='landed';
     else if(b.altitude>K.limit)phase='high';
     else {
       if(wonAt===null&&-b.x>=K.goal)wonAt=ticks*dt;
       if(-b.x>=K.finish)phase='complete';
     }
     if(phase!=='flying'){remaining=0;action=''}
     if(phase!=='flying'||ticks%Math.round(K.historyStep/dt)===0)history.push({x:b.x,h:b.altitude,t:ticks*dt});
   }
   function advance(seconds){
     if(phase!=='flying')return;
     acc+=seconds*K.rate;
     while(acc>=dt-1e-10&&phase==='flying'){step();acc-=dt}
   }
   // Die Höhenprognose hat eine eigene Kopie. Kein Eingriff in die Fahrt.
   // Das Windfeld wirkt im verwendeten Modell nur horizontal.
   function coast(){
     if(!dirty)return forecast;
     dirty=false;
     if(phase!=='flying')return forecast=b.altitude;
     const copy={params:state.params,controls:{},balloon:{...b},time:state.time,events:[]};
     for(let i=0;i<Math.round(K.forecast/dt);i++){
       copy.controls.burner=i<remaining&&action!=='vent';
       copy.controls.vent=i<remaining&&action==='vent';
       B.step(copy,dt,0);
       if(copy.events.some(e=>e.type==='touchdown'))break;
     }
     return forecast=copy.balloon.altitude;
   }
   function read(){
     return {phase,time:ticks*dt,tick:ticks,x:b.x,h:b.altitude,vy:b.vy,vx:b.vx,
       action,burning:action==='heat'||action==='start',venting:action==='vent',
       pulse:remaining*dt,wind:state.derived.wind,temp:b.innerTemp-273.15,
       grounded:b.onGround,wonAt,forecast:coast(),history,commands};
   }
   return {press,advance,read,wind};
 }
 globalThis.lowPass=flight;
})(globalThis.HB);
