// Eine Aufnahme für die ganze Sitzung. Spielzeit und Tonband laufen unabhängig.
// Der erste Handgriff entsperrt Web Audio. Erst der freie Korb setzt den Ton ein.
function flightScore(encoded,settings){
 'use strict';
 let context,bus,buffer,airborne=false,started=false,muted=false,hidden=false;
 function start(){
   if(started||!airborne||!buffer||hidden||muted)return;
   started=true;
   const track=context.createBufferSource();
   track.buffer=buffer;buffer=null;
   bus=context.createGain();
   bus.gain.value=0;
   track.connect(bus).connect(context.destination);
   track.onended=()=>{track.disconnect();bus.disconnect();bus=null};
   const t=context.currentTime;
   bus.gain.setValueAtTime(0,t);
   bus.gain.linearRampToValueAtTime(settings.gain,t+settings.fadeIn);
   track.start(t);
 }
 return {
   async prepare(ctx){
     if(context||!ctx)return;
     context=ctx;
     try{
       const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):
         Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
       encoded=null;
       buffer=await context.decodeAudioData(bytes.buffer);
       start();
     }catch{
       // Ein fehlender Codec darf weder Brenner noch Bedienung unterbrechen.
       console.warn('Die Musik konnte nicht dekodiert werden.');
     }
   },
   lift(){
     if(airborne)return;
     airborne=true;start();
   },
   mute(on){
     muted=on;
     if(bus){
       const t=context.currentTime;
       const level=bus.gain.value;
       bus.gain.cancelScheduledValues(t);
       bus.gain.setValueAtTime(level,t);
       bus.gain.linearRampToValueAtTime(on?0:settings.gain,t+settings.muteFade);
     }else start();
   },
   hidden(on){
     hidden=on;
     if(!context||context.state==='closed')return;
     // Dieselbe Audio-Uhr wie die Geräusche. Kein zweiter Start nach Tabwechsel.
     (on?context.suspend():context.resume()).catch(()=>{});
     if(!on)start();
   }
 };
}
