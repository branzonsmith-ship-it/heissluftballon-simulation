// Ein Druck öffnet ein Ventil für eine feste Zeit. Ort, Luft und Wärme bleiben beim
// Aufsetzen erhalten. Fahrt und Vorschau verwenden denselben Schritt und dasselbe Windfeld.
(function(HB){
 'use strict';
 const K=PassSettings,T=HB.abq.tune,L=HB.abq.level,B=HB.physics.balloon,G=K.graph;
 const dt=T.clock.step,ticks=seconds=>Math.round(seconds/dt);
 function flight(field){
   const state=HB.state.createState({
     params:{volume:L.volume,passengers:L.passengers,groundTemp:L.groundTemp,
       emptyMass:L.emptyMass+L.sandbags*L.sandbagKg-(TakeSettings.standardTanks-K.tanks)*TakeSettings.tankKg,
       windLayers:[{from:-1e4,to:null,speed:0}]},
     balloon:{innerTemp:273.15+K.temp}
   });
   const live={state,tick:0,action:'',remaining:0,at:null,phase:'ready',burnEnd:null,top:0,
     lifted:false,landings:0,lastPeak:0,ignitions:0,vents:0};
   let acc=0,record=null,lastFlight=null;
   // Nur die echte Fahrt zeichnet auf. Auch nach einer langen Reise bleibt der Speicher begrenzt.
   function sample(force=false){
     if(!record)return;
     const a=record.points;
     if(!force&&live.tick-record.last<record.stride)return;
     if(a.length>=G.maxSamples){
       record.points=a.filter((_,i)=>!(i%2));record.stride*=2;
     }
     const point={...read(),t:(live.tick-record.start)*dt};
     if(record.points.at(-1)?.tick===live.tick)record.points.pop();
     record.points.push(point);record.last=live.tick;
   }
   function command(key){
     if(!press(live,key))return false;
     // Die nächste Messung zählt auch die Stöße zum Aufwärmen am Boden.
     if(!record)record={points:[],start:live.tick,last:-1,stride:ticks(G.recordStep),heatTicks:0};
     sample(true);return true;
   }
   function wind(x,h,t){return field.wind(x,h,T.wind.hour*3600+t).u}
   state.params.windLayers[0].speed=wind(0,0,0);
   B.computeDerived(state,0);
   function extinguish(p){
     const b=p.state.balloon;
     p.burnEnd={tick:p.tick,h:b.altitude,temp:b.innerTemp-273.15};
     p.top=b.altitude;
   }
   function press(p,key){
     if(key!=='heat'&&key!=='vent')return false;
     if(p.action==='heat'&&key==='vent')extinguish(p);
     if(key==='heat'){p.ignitions++;p.burnEnd=null}
     else p.vents++;
     // Erneuter Druck verlängert ab jetzt. Kein Stapel unsichtbarer Befehle.
     p.phase='live';p.action=key;p.remaining=ticks(K[key]);
     return true;
   }
   function step(p){
     const s=p.state,b=s.balloon;
     if(p.at===p.tick){p.at=null;press(p,'heat')}
     s.params.windLayers[0].speed=wind(b.x,b.altitude,p.tick*dt);
     s.controls.burner=p.action==='heat';
     s.controls.vent=p.action==='vent';
     s.events.length=0;
     B.step(s,dt,0);
     p.tick++;
     if(p.remaining&&!--p.remaining){
       if(p.action==='heat')extinguish(p);
       p.action='';
     }
     if(p.burnEnd)p.top=Math.max(p.top,b.altitude);
     if(!b.onGround)p.lifted=true;
     p.lastPeak=Math.max(p.lastPeak,b.altitude);
     if(s.events.some(e=>e.type==='touchdown')){
       p.landings++;p.at=null;
     }
     // Am ruhenden Korb wartet die Modelluhr auf den nächsten Handgriff.
     if(!p.remaining&&b.altitude===0&&s.derived.netKg<=0){p.phase='rest';p.at=null}
   }
   function advance(seconds){
     if(live.phase!=='live')return;
     acc+=seconds*K.rate;
     while(acc>=dt-1e-10&&live.phase==='live'){
       const action=live.action,landings=live.landings;
       if(record&&(live.action==='heat'||live.at===live.tick))record.heatTicks++;
       step(live);acc-=dt;
       const touchdown=live.landings!==landings;
       sample(action!==live.action||touchdown);
       if(touchdown&&record){
         lastFlight={points:record.points,duration:(live.tick-record.start)*dt,heat:record.heatTicks*dt};
         record=null;
       }
     }
     if(live.phase==='rest')acc=0;
   }
   function copy(){
     return {...live,at:null,state:{balloon:{...state.balloon},time:state.time,controls:{},events:[],
       params:{...state.params,windLayers:state.params.windLayers.map(l=>({...l}))}}};
   }
   function delayTicks(seconds){
     return ticks(Math.min(G.future,Math.max(0,seconds)));
   }
   // Keine zweite Physik für das Diagramm. Nur der angesetzte Heizstoß unterscheidet die Kurven.
   function trace(seconds=null){
     const p=copy(),points=[],stride=ticks(G.step),end=ticks(G.future);
     if(seconds!==null&&p.phase==='live')p.at=p.tick+delayTicks(seconds);
     let fired=false;
     for(let i=0;i<=end;i++){
       const b=p.state.balloon;
       if(i%stride===0||p.phase!=='live'||i===end)points.push({t:i*dt,h:b.altitude,x:b.x});
       if(i===end||p.phase!=='live')break;
       if(p.at!==null&&p.at===p.tick)fired=true;
       step(p);
     }
     return {points,fired};
   }
   function schedule(seconds){
     if(seconds===null){live.at=null;return true}
     if(live.phase!=='live'||!Number.isFinite(seconds)||seconds<0||seconds>=G.future)return false;
     if(!trace(seconds).fired)return false;
     live.at=live.tick+delayTicks(seconds);
     return true;
   }
   function read(){
     const b=state.balloon,d=state.derived,p=live;
     return {phase:p.phase,tick:p.tick,time:p.tick*dt,x:b.x,h:b.altitude,vy:b.vy,vx:b.vx,
       action:p.action,burning:p.action==='heat',venting:p.action==='vent',pulse:p.remaining*dt,
       wind:d.wind,slip:d.wind-b.vx,temp:b.innerTemp-273.15,outside:d.outsideTemp-273.15,
       balance:d.equilibriumTemp-273.15,net:d.netKg,insideMass:d.innerAirMass,displaced:d.displacedAirMass,load:d.mass,
       grounded:b.onGround,landings:p.landings,ignitions:p.ignitions,vents:p.vents,lifted:p.lifted,
       overheat:d.overheated,top:p.top,peak:p.lastPeak,burnEnd:p.burnEnd?{...p.burnEnd}:null,
       scheduled:p.at===null?null:(p.at-p.tick)*dt};
   }
   return {press:command,advance,read,wind,trace,schedule,lastFlight:()=>lastFlight};
 }
 globalThis.lowPass=flight;
})(globalThis.HB);
