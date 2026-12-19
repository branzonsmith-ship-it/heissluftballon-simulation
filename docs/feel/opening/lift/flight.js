'use strict';
// Übergabe vom Aufrichten an die Flugbewegung im Schnittentwurf.
globalThis.openingFlight = function({K,weather,mix}){
 // Dieselben Kräfte wie im Spiel. Ab der aufgerichteten Hülle gilt die volle Modellgröße.
 function flight(){
   const L=HB.abq.level;
   const state=HB.state.createState({params:{volume:L.volume,passengers:L.passengers,groundTemp:L.groundTemp,
     emptyMass:L.emptyMass+L.sandbags*L.sandbagKg},balloon:{innerTemp:273.15+59,x:K.basketX}});
   const track=[], b=state.balloon,step=HB.abq.tune.clock.step;
   for(let i=0;i<=(K.run-K.stand)*K.timeScale/step+1;i++){
     track.push({...b});
     state.params.windSpeed=weather.wind(b.x,b.altitude,HB.abq.tune.wind.hour*3600+i*step).u;
     state.params.windLayers=[{from:-1e4,to:null,speed:state.params.windSpeed}];
     state.controls.burner=i*step<K.pulse;
     HB.physics.balloon.step(state,step,0);
   }
   return t=>{
     const index=Math.max(0,(t-K.stand)*K.timeScale/step),j=Math.floor(index);
     const a=track[j],b=track[j+1]||a;
     return {x:mix(a.x,b.x,index-j),h:mix(a.altitude,b.altitude,index-j)};
   }
 }

 return flight();
};
