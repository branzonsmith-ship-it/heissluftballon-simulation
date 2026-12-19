async function playPass(createWindField,music){
 'use strict';
 const K=PassSettings,$=s=>document.getElementById(s);
 const stage=$('stage'),canvas=$('world'),view=$('eye'),launch=$('launch');
 const set=(el,text)=>{if(el.textContent!==text)el.textContent=text};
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
 const render=passView(canvas,images,field),audio=openingFoley();
 const asMetres=n=>n.toFixed(1).replace('.',',')+' m';
 const pressed=(el,on)=>{if(el.getAttribute('aria-pressed')!==String(on))el.setAttribute('aria-pressed',String(on))};
 const touch=matchMedia('(pointer:coarse)').matches;
 let sim,request=0,last=null,retry=false,clean=false,phase='',won=false;
 let width,height;
 const announce=msg=>set($('talk'),msg);
 function clear(on){
   clean=on;stage.dataset.clear=String(on);pressed(view,on);
 }
 function explain(f){
   const last=f.commands.at(-1),start=last.tick*HB.abq.tune.clock.step/K.rate;
   if(f.phase==='complete')return 'Die ganze Strecke unter '+K.limit+' m.';
   if(f.phase==='high'){
     if(last.action==='vent')return 'Das Ventil war schon offen. Der Korb stieg noch '+asMetres(f.h-last.h)+'.';
     const at=f.history.find(p=>p.t>=start*K.rate+K[last.action]);
     return at?'Nach dem Heizstoß stieg der Korb noch '+asMetres(f.h-at.h)+'.':'Der Korb stieg beim Heizen über die Grenze.';
   }
   if(last.action==='start')return 'Nach dem Erlöschen der Flamme stieg der Korb noch bis auf '+asMetres(Math.max(...f.history.map(p=>p.h)))+'.';
   if(last.action==='vent')return 'Beim Öffnen des Ventils war der Korb '+asMetres(last.h)+' hoch.';
   const peak=Math.max(last.h,...f.history.filter(p=>p.t>start*K.rate).map(p=>p.h));
   if(peak-last.h<.05)return 'Letzter Heizstoß bei '+asMetres(last.h)+'. Der Korb sank weiter.';
   return 'Nach dem letzten Heizstoß stieg der Korb noch um '+asMetres(peak-last.h)+'.';
 }
 function draw(){
   const f=sim.read(),ready=f.phase==='ready',live=f.phase==='flying',end=!live&&!ready;
   if(live&&!f.grounded)music?.lift();
   const inside=!retry&&!reduced&&!end&&f.time/K.rate<K.cut;
   if(stage.dataset.view!==(inside?'inside':'field'))stage.dataset.view=inside?'inside':'field';
   if(f.phase!==phase){
     phase=stage.dataset.phase=f.phase;
     launch.hidden=live;$('heat').hidden=$('vent').hidden=!live;
     $('reason').hidden=!end;$('again').hidden=!live;
     set(launch.lastElementChild,ready?'Abheben':'Noch einmal');
     if(end){
       clear(false);audio.stop();
       if(f.phase==='landed')audio.sound('touch');
       const result=f.phase==='complete'?'Angekommen':f.phase==='high'?'Zu hoch':'Aufgesetzt';
       set($('title'),f.phase==='complete'?K.finish+' m geschafft':asMetres(-f.x));
       const note=f.wonAt!==null?(f.phase==='complete'?result:result+'. '+K.goal+' m geschafft.'):
         result+'. Zum Ziel fehlten '+asMetres(K.goal+f.x)+'.';
       set($('note'),note);set($('reason'),explain(f));
       announce($('title').textContent+'. '+note+' Noch einmal mit der Leertaste.');
     }else{
       set($('note'),'Bleib unter '+K.limit+' m, ohne aufzusetzen.');
       if(live)announce('Heizstoß mit Pfeil hoch. Ventil mit Pfeil runter.');
     }
   }
   if(ready||inside)set($('title'),K.goal+' m im Tiefflug');
   if(live&&!inside){
     if(!won&&f.wonAt!==null){
       won=true;stage.dataset.won='yes';announce(K.goal+' Meter geschafft. Weiterflug bis '+K.finish+' Meter.');
       set($('note'),K.goal+' m geschafft. Bleib unter '+K.limit+' m.');
     }
     set($('title'),Math.floor(-f.x)+' von '+(won?K.finish:K.goal)+' m');
   }
   pressed($('heat'),f.burning);pressed($('vent'),f.venting);
   render(f,reduced,clean,width,height,!inside);
 }
 function fit(){
   const box=canvas.getBoundingClientRect();
   width=Math.max(1,box.width);height=Math.max(1,box.height);
   const ratio=Math.min(devicePixelRatio,K.maxPixels/Math.max(width,height));
   canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
   draw();
 }
 function tick(now){
   request=0;
   if(document.hidden)return;
   const dt=last===null?0:Math.min(K.maxFrame,Math.max(0,(now-last)/1000));
   last=now;sim.advance(dt);draw();
   if(phase==='flying')request=requestAnimationFrame(tick);
 }
 function fresh(quick){
   cancelAnimationFrame(request);request=0;last=null;audio.stop();clear(false);
   sim=lowPass(field);won=false;stage.dataset.won='no';retry=quick;
 }
 function act(key){
   if(!sim.press(key))return;
   const context=audio.unlock();
   if(context)music?.prepare(context);
   audio.sound(key==='vent'?'vent':'fire',K[key]/K.rate);
   draw();if(!request)request=requestAnimationFrame(tick);
 }
 function begin(){
   if(phase==='flying')return;
   if(phase!=='ready')fresh(true);
   act('start');
 }
 function again(){fresh(true);act('start')}
 function mute(){
   const muted=audio.mute();
   pressed($('mute'),muted);
   if(music&&!muted&&phase!=='ready')music.prepare(audio.unlock());
   music?.mute(muted);
 }
 function hide(){clear(!clean);draw()}
 launch.onclick=begin;$('heat').onclick=()=>act('heat');$('vent').onclick=()=>act('vent');
 $('again').onclick=again;$('mute').onclick=mute;view.onclick=hide;
 canvas.onclick=()=>{if(phase==='ready')begin();else if(touch&&clean)hide()};
 addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return;
   if(e.code==='Enter'&&e.target.tagName==='BUTTON')return;
   const fn={
     Space:()=>phase==='flying'?act('heat'):begin(),
     ArrowUp:()=>phase==='flying'?act('heat'):begin(),
     ArrowDown:()=>act('vent'),KeyV:()=>act('vent'),Enter:begin,
     KeyR:again,KeyH:hide,KeyM:mute,Escape:()=>{clear(false);draw()}
   }[e.code];
   if(fn){e.preventDefault();if(!e.repeat)fn()}
 });
 addEventListener('resize',fit);
 document.addEventListener('visibilitychange',()=>{
   last=null;
   music?.hidden(document.hidden);
   if(document.hidden){cancelAnimationFrame(request);request=0;audio.stop()}
   else if(phase==='flying'&&!request)request=requestAnimationFrame(tick);
 });
 document.querySelector('nav').hidden=false;document.querySelector('footer').hidden=false;
 fresh(false);fit();
}
