async function playPass(createWindField,music){
 'use strict';
 const K=PassSettings,G=K.graph,$=id=>document.getElementById(id);
 const stage=$('stage'),canvas=$('world'),plot=$('plot'),forecast=$('forecast');
 const set=(el,text)=>{if(el.textContent!==text)el.textContent=text};
 const flag=(name,on)=>{if(stage.dataset[name]!==String(on))stage.dataset[name]=String(on)};
 const pressed=(el,on)=>{if(el.getAttribute('aria-pressed')!==String(on))el.setAttribute('aria-pressed',String(on))};
 const say=msg=>set($('talk'),msg),num=(n,d=1)=>n.toFixed(d).replace('.',',');
 const images={},field=createWindField(studioData.profile);
 try{
   await Promise.all(Object.entries(studioData.pictures).map(async([id,url])=>{
     const image=images[id]=new Image();image.src=url;await image.decode();
   }));
 }catch{
   set($('note'),'Das Gelände fehlt. Bitte die vollständige HTML-Datei öffnen.');return;
 }
 Object.assign(TakeSettings.sound,K.audio);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const render=passView(canvas,images,field),audio=openingFoley(),graph=passPlot(plot);
 let sim=lowPass(field),request=0,last=null,wide=reduced,paused=false,clean=false,edit=null;
 let width,height,cache=null;
 const stopped=()=>paused||edit!==null||document.hidden;
 const visible=()=>!clean&&!forecast.hidden;
 const review=()=>sim.read().phase==='rest'?sim.lastFlight():null;
 const timeText=t=>num(t,t%1===0?0:1)+' s';
 const instructions=$('hint').textContent;

 function instrument(f){
   const rest=f.phase==='rest'&&!edit?.sample,inside=f.phase==='ready'||!wide;
   const deficit=f.balance-f.temp;
   const label=rest?(f.landings?'Aufgesetzt':'Am Boden'):inside?'Abheben':num(f.temp)+' °C';
   set($('title'),label);
   $('unit').hidden=rest||inside;
   set($('unit'),rest||inside?'':' in der Hülle');
   let note;
   const trip=rest&&sim.lastFlight(),landed=trip&&trip.points.at(-1).tick===f.tick;
   if(rest){
     note=landed?num(trip.heat)+' s geheizt · '+num(trip.duration)+' s bis zum Aufsetzen':
       num(f.temp)+' °C in der Hülle. Zum Schweben fehlen '+(deficit<.05?'< 0,1':num(deficit))+' °C.';
   }else if(inside)note='Wie lange trägt dich ein Heizstoß?';
   else if(paused){
     note=num(f.outside)+' °C draußen · '+num(f.balance)+' °C zum Schweben';
   }else if(f.overheat)note='Die Hülle hat ihre Temperaturgrenze erreicht.';
   else if(f.burning)note=f.vy<0?'Die Luft wird wärmer. Der Korb sinkt noch.':'Die Luft in der Hülle wird leichter.';
   else if(f.venting)note='Oben entweicht warme Luft.';
   else if(f.grounded)note='Die Flamme ist aus.';
   else if(f.vy>0&&f.net<0)note='Der Auftrieb reicht nicht mehr. Der Korb steigt noch.';
   else if(f.vy>0)note='Die Luft kühlt ab. Der Korb steigt weiter.';
   else if(f.net>0)note='Der Auftrieb überwiegt. Der Korb sinkt noch.';
   else note='Die Luft kühlt ab. Der Korb sinkt.';
   set($('note'),note);
   $('reason').hidden=!paused&&!landed;
   if(landed){
     set($('reason'),'Zum Schweben fehlen '+(deficit<.05?'< 0,1':num(deficit))+' °C.');
   }
   if(paused){
     const less=num(f.displaced-f.insideMass);
     set($('reason'),'Die Luft in der Hülle wiegt '+less+' kg weniger als dasselbe Volumen Außenluft. Zu tragen sind '+num(f.load,0)+' kg.');
   }
 }
 function updateCurve(f){
   if(!visible())return;
   const trip=f.phase==='rest'?sim.lastFlight():null;
   if(!trip&&!edit&&cache&&!cache.edit&&f.time-cache.time<G.refresh&&(f.scheduled===null)===(cache.t===null))return;
   plot.setAttribute('aria-label',trip?'Flugverlauf in Sekunden':'Heizstoß in Sekunden');
   plot.setAttribute('aria-valuemax',trip?trip.duration:G.future-G.step);
   if(trip){
     const p=edit?.sample;
     flag('plan',false);
     set($('key'),p?timeText(p.t)+' nach Start':'Flugverlauf');
     set($('plan'),p?'Zurück zum Boden':'Zurückspulen');
     $('plan').title='Flugverlauf mit dem Finger abfahren';
     $('cancel').hidden=true;
     plot.setAttribute('aria-valuenow',p?p.t:trip.duration);
     plot.setAttribute('aria-valuetext',p?timeText(p.t)+' nach Start, '+num(p.h)+' m':'Aufgesetzt');
     set($('hint'),'Im Flugverlauf ziehen oder mit den Pfeiltasten zurückblicken. Escape kehrt zum Boden zurück.');
     graph.paint(trip,null,null,0,p);return;
   }
   $('plan').title='Zeitpunkt auf der Kurve wählen';
   set($('hint'),instructions);
   const t=edit?edit.t:f.scheduled;
   const base=edit?.base||sim.trace(),other=t!==null?sim.trace(t):null;
   if(other&&!other.fired&&!edit){
     sim.schedule(null);cache=null;say('Vor dem geplanten Heizstoß setzt der Korb auf.');
     updateCurve(sim.read());return;
   }
   cache={edit:!!edit,time:f.time,t};
   const valid=!!other?.fired;
   flag('plan',valid);
   const name=t===null?'+ Heizstoß planen':!valid?'Vorher aufgesetzt':
     edit&&edit.id===null?'In '+timeText(t)+' heizen ✓':'Heizstoß in '+timeText(t);
   set($('key'),valid?'Ohne Stoß':'Flughöhe');
   set($('plan'),name);
   $('cancel').hidden=t===null;
   $('cancel').setAttribute('aria-label',edit?'Vorschau verwerfen':'Geplanten Heizstoß löschen');
   plot.setAttribute('aria-valuenow',t===null?0:Number(t.toFixed(2)));
   plot.setAttribute('aria-valuetext',t===null?'Kein Heizstoß geplant':name);
   graph.paint(base,other,t,edit?.range||0);
 }
 function draw(redraw=true){
   const f=sim.read(),live=f.phase==='live';
   if(f.time/K.rate>=K.cut||f.phase==='rest')wide=true;
   if(live&&!f.grounded)music?.lift();
   flag('view',wide?'field':'inside');flag('phase',f.phase);
   flag('paused',paused);flag('editing',!!edit);flag('clear',clean);
   pressed($('pause'),paused);pressed($('eye'),clean);
   $('pause').disabled=!live||!wide;
   $('pause').setAttribute('aria-label',paused?'Weiterfliegen':'Pause');
   $('pause').title=paused?'Weiterfliegen (P)':'Pause (P)';
   pressed($('heat'),f.burning);pressed($('vent'),f.venting);
   forecast.hidden=(!live&&!sim.lastFlight())||!wide;
   if(forecast.hidden)flag('plan',false);
   const frame=edit?.sample||f;
   instrument(frame);
   if(redraw)render(frame,reduced,clean,width,height,wide);
   updateCurve(f);
 }
 function fit(){
   const box=canvas.getBoundingClientRect();
   width=Math.max(1,box.width);height=Math.max(1,box.height);
   const ratio=Math.min(devicePixelRatio,K.maxPixels/Math.max(width,height));
   canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
   cache=null;draw();
 }
 function run(){
   if(request||stopped()||sim.read().phase!=='live')return;
   if(last===null)last=performance.now();
   request=requestAnimationFrame(tick);
 }
 function clock(){
   cancelAnimationFrame(request);request=0;last=null;
   if(stopped())audio.stop();
   music?.hidden(stopped());
   run();
 }
 function tick(now){
   request=0;
   if(stopped())return;
   const dt=last===null?0:Math.min(K.maxFrame,Math.max(0,(now-last)/1000));
   last=now;
   const before=sim.read();sim.advance(dt);
   const f=sim.read();
   if(f.ignitions!==before.ignitions){
     audio.stop();audio.sound('fire',f.pulse/K.rate);cache=null;
     say('Geplanter Heizstoß.');
   }
   if(f.landings>before.landings){audio.sound('touch');say('Aufgesetzt.')}
   if(f.phase==='rest'){last=null;cache=null}
   draw();run();
 }
 function act(key){
   const idle=sim.read().phase!=='live';
   if(!sim.press(key))return;
   const context=audio.unlock();
   if(context)music?.prepare(context);
   audio.stop();
   if(edit||paused){edit=null;paused=false;clock()}
   audio.sound(key==='heat'?'fire':'vent',K[key]/K.rate);
   if(idle)last=performance.now();
   cache=null;draw();run();
 }
 function reset(){
   sim=lowPass(field);edit=null;cache=null;wide=reduced;paused=false;clean=false;
   audio.stop();clock();draw();
 }
 function hide(){
   edit=null;clean=!clean;cache=null;
   clock();draw();
 }
 function pause(){
   if($('pause').disabled)return;
   clean=false;edit=null;paused=!paused;cache=null;
   clock();draw();
 }
 function mute(){
   const muted=audio.mute();
   pressed($('mute'),muted);
   if(music&&!muted&&sim.read().phase!=='ready')music.prepare(audio.unlock());
   music?.mute(muted);
 }
 function preview(t,id=null){
   if(!visible())return;
   const trip=review();
   if(trip){
     const sample=trip.points.reduce((a,b)=>Math.abs(a.t-t)<=Math.abs(b.t-t)?a:b);
     if(edit?.sample===sample&&edit.id===id)return;
     edit={id,t,sample};draw();return;
   }
   if(!edit){
     const f=sim.read(),base=sim.trace();
     // Beim Schieben bleibt die Höhe der Achse fest. Der frühestmögliche volle Stoß
     // ergibt den oberen Vergleichswert, auch während eines laufenden Stoßes.
     const range=graph.peak(sim.trace(f.burning?f.pulse:0));
     edit={id,t,base,range};clock();
   }else{edit.id=id;edit.t=t}
   cache=null;draw(false);
 }
 function finish(apply){
   if(!edit)return;
   if(edit.sample){edit=null;draw();return}
   if(apply){
     const ok=sim.schedule(edit.t);
     say(ok?'Heizstoß in '+timeText(edit.t)+' geplant.':'Der Korb setzt vorher auf.');
   }
   edit=null;cache=null;draw(false);clock();
 }
 function remove(){
   if(edit){finish(false);return}
   sim.schedule(null);cache=null;draw(false);say('Heizstoß gelöscht.');
 }
 function initial(){
   const trip=review();
   if(trip)return trip.points.reduce((a,b)=>a.h>b.h?a:b).t;
   const f=sim.read();
   return f.scheduled??Math.min(G.grid,Math.floor(sim.trace().points.at(-1).t/2));
 }
 function togglePlan(){
   if(edit){finish(true);return}
   preview(initial());plot.focus({preventScroll:true});
 }
 function outside(e){
   const box=plot.getBoundingClientRect(),m=G.cancelMargin;
   return e.clientY<box.top-m||e.clientY>box.bottom+m||e.clientX<box.left-m||e.clientX>box.right+m;
 }
 plot.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return;
   e.preventDefault();plot.setPointerCapture(e.pointerId);
   preview(graph.position(e.clientX,review()),e.pointerId);
 };
 plot.onpointermove=e=>{
   if(e.pointerId!==edit?.id)return;
   const t=graph.position(e.clientX,review());
   if(t!==edit.t)preview(t,e.pointerId);
 };
 plot.onpointerup=e=>{
   if(e.pointerId!==edit?.id)return;
   edit.t=graph.position(e.clientX,review());finish(!outside(e));
 };
 plot.onlostpointercapture=plot.onpointercancel=e=>{if(e.pointerId===edit?.id)finish(false)};
 plot.onblur=()=>{if(edit?.id===null&&!document.hasFocus())finish(false)};
 $('plan').onclick=togglePlan;$('cancel').onclick=remove;
 $('pause').onclick=pause;$('mute').onclick=mute;$('eye').onclick=hide;
 for(const id of ['heat','vent']){
   $(id).onpointerdown=e=>{if(e.button===0)act(id)};
   $(id).onclick=e=>{if(!e.detail)act(id)};
 }
 canvas.onclick=()=>{if(clean)hide();else if(edit)finish(false);else if(sim.read().phase==='ready')act('heat')};
 addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return;
   if(e.code==='Enter'&&e.target.tagName==='BUTTON')return;
   if(visible()&&(e.target===plot||edit?.id===null)){
     if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
       e.preventDefault();
       const t=(edit?.t??review()?.duration??initial())+(e.code==='ArrowLeft'?-1:1)*G.keyStep;
       preview(Math.max(0,Math.min(review()?.duration??G.future-G.step,t)));return;
     }
     if(e.code==='Enter'){e.preventDefault();if(!e.repeat)togglePlan();return}
     if(e.code==='Delete'||e.code==='Backspace'){e.preventDefault();remove();return}
   }
   const fn={
     Space:()=>act('heat'),ArrowUp:()=>act('heat'),ArrowDown:()=>act('vent'),KeyV:()=>act('vent'),
     Enter:()=>act('heat'),KeyR:reset,KeyH:hide,KeyM:mute,KeyP:pause,
     Escape:()=>{if(edit)finish(false);else if(clean)hide();else if(paused)pause();else if(sim.read().scheduled!==null)remove()}
   }[e.code];
   if(fn){e.preventDefault();if(!e.repeat)fn()}
 });
 addEventListener('resize',fit);
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden&&edit)finish(false);
   clock();
 });
 document.querySelector('nav').hidden=false;document.querySelector('footer').hidden=false;
 fit();
}
