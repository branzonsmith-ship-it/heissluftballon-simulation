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
 const timeText=t=>num(t,t%1===0?0:1)+' s';
 plot.setAttribute('aria-valuemax',G.future-G.step);

 function instrument(f){
   const rest=f.phase==='rest',inside=f.phase==='ready'||!wide;
   const deficit=f.balance-f.temp;
   const label=rest?(f.landings?'Aufgesetzt':'Am Boden'):inside?'Abheben':num(f.temp)+' °C';
   set($('title'),label);
   $('unit').hidden=rest||inside;
   set($('unit'),rest||inside?'':' in der Hülle');
   let note;
   if(rest){
     note=num(f.temp)+' °C in der Hülle. Zum Schweben fehlen '+(deficit<.05?'< 0,1':num(deficit))+' °C.';
   }else if(inside)note='Wie lange trägt dich ein Heizstoß?';
   else if(paused){
     note=num(f.outside)+' °C draußen · '+num(f.balance)+' °C zum Schweben';
   }else if(f.overheat)note='Die Hülle hat ihre Temperaturgrenze erreicht.';
   else if(f.burning)note=f.vy<0?'Die Luft wird wärmer. Der Korb sinkt noch.':'Die Luft in der Hülle wird leichter.';
   else if(f.venting)note='Oben entweicht warme Luft.';
   else if(f.grounded)note='Die Flamme ist aus.';
   else if(f.vy>0)note='Die Luft kühlt ab. Der Korb steigt weiter.';
   else if(f.net>0)note='Der Auftrieb überwiegt. Der Korb sinkt noch.';
   else note='Die Luft kühlt ab. Der Korb sinkt.';
   set($('note'),note);
   $('reason').hidden=!paused;
   if(paused){
     const less=num(f.displaced-f.insideMass);
     set($('reason'),'Die Luft in der Hülle wiegt '+less+' kg weniger als dasselbe Volumen Außenluft. Zu tragen sind '+num(f.load,0)+' kg.');
   }
 }
 function updateCurve(f){
   if(!visible())return;
   const t=edit?edit.t:f.scheduled;
   if(cache&&cache.edit===edit&&cache.time===f.time&&cache.t===t)return;
   if(!edit&&cache&&!cache.edit&&f.time-cache.time<G.refresh&&(t===null)===(cache.t===null))return;
   const base=edit?.base||sim.trace(),other=t!==null?sim.trace(t):null;
   if(other&&!other.fired&&!edit){
     sim.schedule(null);cache=null;say('Vor dem geplanten Heizstoß setzt der Korb auf.');
     updateCurve(sim.read());return;
   }
   cache={edit,time:f.time,t};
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
   pressed($('heat'),f.burning);pressed($('vent'),f.venting);
   forecast.hidden=!live||!wide;
   if(forecast.hidden)flag('plan',false);
   instrument(f);
   if(redraw)render(f,reduced,clean,width,height,wide);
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
   if(clean)paused=false;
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
   preview(graph.position(e.clientX),e.pointerId);
 };
 plot.onpointermove=e=>{
   if(e.pointerId!==edit?.id)return;
   const t=graph.position(e.clientX);
   if(t!==edit.t)preview(t,e.pointerId);
 };
 plot.onpointerup=e=>{
   if(e.pointerId!==edit?.id)return;
   edit.t=graph.position(e.clientX);finish(!outside(e));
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
       const t=(edit?.t??initial())+(e.code==='ArrowLeft'?-1:1)*G.keyStep;
       preview(Math.max(0,Math.min(G.future-G.step,t)));return;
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
