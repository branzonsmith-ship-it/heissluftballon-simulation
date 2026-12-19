// Kurze, trockene Geräusche. Nur nach Eingabe. Kein Musikbett.
globalThis.openingFoley=function(){
 const K=TakeSettings,A=K.sound;
 let ctx,noise,bus,active=new Set(),muted=false;
 function unlock(){
   const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
   if(!AC||muted)return;
   try{
     if(!ctx){
       ctx=new AC();bus=ctx.createGain();bus.gain.value=A.level;bus.connect(ctx.destination);
       noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*A.grain),ctx.sampleRate);
       const data=noise.getChannelData(0);
       for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
     }
     if(ctx.state==='suspended')ctx.resume().catch(()=>{});
     return ctx;
   }catch{muted=true}
 }
 function voice(hz,gain,len,delay=0,q=0){
   const t=ctx.currentTime+delay;
   const source=q?ctx.createBufferSource():ctx.createOscillator(),amp=ctx.createGain();
   if(q){
     source.buffer=noise;source.loop=true;
     const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=hz;filter.Q.value=q;
     source.connect(filter);filter.connect(amp);
   }else{
     source.frequency.value=hz;source.frequency.exponentialRampToValueAtTime(hz*.63,t+len);
     source.connect(amp);
   }
   amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(gain,t+A.attack);
   if(q&&len>.3)amp.gain.setValueAtTime(gain,t+len-A.tail);
   amp.gain.exponentialRampToValueAtTime(.0001,t+len);
   amp.connect(bus);source.onended=()=>{active.delete(source);amp.disconnect()};
   source.start(t);source.stop(t+len);active.add(source);
 }
 function sound(kind,seconds=K.burnSeconds/K.rate){
   if(muted||!ctx||!bus)return;
   if(kind==='click'||kind==='seat'||kind==='lift'){
     const latch=kind==='click',lift=kind==='lift';
     voice(A.clickHz,A.bolt,A.tick,0,1.3);
     if(!lift){
       voice(A.bodyHz*(latch?.72:1),A.seat,A.bolt,A.tick*.56);
       voice(A.clickHz*2.7,A.tick,A.tail,A.tick,1.7);
     }
   }else if(kind==='fire'){
     voice(A.clickHz,A.seat,A.tick,0,1);
     voice(A.burnHz,A.fire,seconds,0,3.8);
     voice(A.burnHz*4,A.fire*.28,seconds,0,.8);
   }else if(kind==='vent'){
     voice(A.ventHz,A.hiss,seconds,0,.7);
   }else if(kind==='touch'){
     voice(A.bodyHz,A.impact,A.felt,0,.8);
   }else if(kind==='motor'){
     voice(A.idle*3,A.motor,(6-K.driveFrom)/K.driveSpeed,0,5);
   }
 }
 function stop(){for(const src of active)src.stop();active.clear()}
 return {unlock,sound,stop,mute(){muted=!muted;if(muted)stop();else unlock();return muted}};
};
