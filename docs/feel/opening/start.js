async function launchOpening(createWindField){
 'use strict';
 const $=id=>document.getElementById(id);
 const K=TakeSettings,G=K.glass,cv=$('view'),stage=$('stage'),audio=openingFoley();
 const {profile,pictures}=studioData;
 const wind=WindStudy.create(createWindField,profile),weather=createWindField(profile);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scene=createOpening({wind,weather,quietMotion:reduced,sound:audio.sound});
 const imgs={};
 try{
   await Promise.all(Object.entries(pictures).map(([id,url])=>new Promise((resolve,reject)=>{
     const img=imgs[id]=new Image();img.onload=resolve;img.onerror=()=>reject(Error(id));img.src=url;
   })));
 }catch(err){
   const msg=document.querySelector('.error');msg.hidden=false;
   msg.textContent='Bild fehlt · '+err.message+'. Bitte die vollständige HTML-Datei öffnen.';return;
 }
 const draw=openingCamera(cv,imgs);
 const mark=(id,value)=>{const label=$(id);if(label.textContent!==value)label.textContent=value};
 let last=0,request=0,pointer=null,clean=false,previous='';
 function controls(s){
   if(stage.dataset.shot!==s.shot)stage.dataset.shot=s.shot;
   const bed=s.shot==='bed',field=s.shot==='field',f=s.flight;
   $('controls').hidden=clean||s.shot==='click';
   $('meter').hidden=!field;$('label').hidden=!bed;
   $('again').hidden=!field;
   $('action').hidden=bed&&!s.n;
   $('action').disabled=s.shot==='click'||!!f?.burning||s.dragging!==undefined;
   const text={strap:'Ballon verladen',click:'',bed:s.secondLook?'Zum Startplatz':'Losfahren',
     drive:'Zum Startplatz',field:f?.done?'Wiederholen':f?.burning?'Heizt …':f?.strokes?'Noch ein Heizstoß':'Ein Heizstoß'};
   mark('verb',text[s.shot]);
   for(const b of s.bottles){
     const el=$('b'+b.id);el.hidden=!bed;
     if(!bed)continue;
     el.setAttribute('aria-label','Flasche '+(b.id+1)+(b.seat<0?' in den Korb setzen':' herausnehmen'));
     el.setAttribute('aria-pressed',String(b.seat>=0));
     Object.assign(el.style,{left:100*(b.x-G.radius)/K.width+'%',top:100*(b.y-G.height)/K.height+'%',
       width:200*G.radius/K.width+'%',height:100*G.height/K.height+'%'});
   }
   if(bed){
     const title=['Gasflasche in den Korb ziehen','Reserve mitnehmen?','Beide Flaschen an Bord'][s.n];
     const info=s.n===1?s.mass+' kg  ·  Reserve +'+K.tankKg+' kg':'Last '+s.mass+' kg';
     if($('label').textContent!==title+info){
       const small=document.createElement('em');small.textContent=info;
       $('label').replaceChildren(title,small);
     }
   }else if(field){
     mark('degrees',Math.round(f.temperature)+' °C');
     mark('capacity',Math.round(f.lift)+' kg');mark('weight',f.mass+' kg');
   }
   const desc={strap:'Gurt auf der Ballonhülle',click:'Der Gurt sitzt',bed:'Offene Ladefläche. Jede Flasche lässt sich auch antippen.',
     drive:'Ein Windband dreht sich beim Bremsen.',field:f?.done?'Der Versuch ist zu Ende.':f?.h>0?'Der Korb hebt ab.':'Der Korb ruht auf dem Boden.'};
   if(cv.getAttribute('aria-label')!==desc[s.shot])cv.setAttribute('aria-label',desc[s.shot]);
   if(s.shot!==previous){
     if(previous==='drive')audio.stop();
     previous=s.shot;cv.style.cursor=s.shot==='strap'?'pointer':'default';
   }
 }
 function wake(){
   if(!request&&!document.hidden)request=requestAnimationFrame(frame);
 }
 function frame(now){
   request=0;
   const dt=last?Math.min(K.maxFrame,Math.max(0,(now-last)/1000)):0;
   last=now;scene.tick(dt);
   const s=scene.read();
   const running=s.shot==='click'||s.shot==='drive'||s.settling||
    (s.shot==='field'&&!s.flight.done&&(!reduced||s.flight.strokes>0));
   draw(s);controls(s)
   if(running)request=requestAnimationFrame(frame);
   else last=0;
 }
 function size(){
   const w=Math.min(K.maxPixels,Math.max(K.width/2,Math.round(cv.getBoundingClientRect().width*devicePixelRatio/2)*2));
   cv.width=w;cv.height=w/2;wake();
 }
 function loc(e){
   const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*K.width/r.width,(e.clientY-r.top)*K.height/r.height];
 }
 function act(){
   if(pointer!==null)return;
   audio.unlock();
   if(scene.read().flight?.done){audio.stop();scene.reload();scene.action()}
   else scene.action();
   wake();
 }
 function reload(){if(pointer!==null)return;audio.stop();scene.reload();clean=false;wake()}
 function reset(){cancel();audio.stop();scene.reset();clean=false;wake()}
 function cancel(){
   if(pointer!==null){scene.end(0,0,true);pointer=null;cv.style.cursor='default'}
   last=0;wake();
 }
 cv.addEventListener('pointerdown',e=>{
   if(pointer!==null||!e.isPrimary||e.button!==0)return;
   audio.unlock();
   const s=scene.read();
   if(s.shot==='strap'||(s.shot==='field'&&clean)){act();return}
   if(s.shot==='bed'&&scene.begin(...loc(e))){
     pointer=e.pointerId;cv.setPointerCapture(pointer);cv.style.cursor='grabbing';wake();
   }
 });
 cv.addEventListener('pointermove',e=>{
   if(pointer===e.pointerId){scene.pull(...loc(e));wake()}
   else if(stage.dataset.shot==='bed')cv.style.cursor=scene.pick(...loc(e))>=0?'grab':'default';
 });
 cv.addEventListener('pointerup',e=>{
   if(pointer!==e.pointerId)return;
   scene.end(...loc(e));pointer=null;cv.style.cursor='default';wake();
 });
 for(const evt of ['pointercancel','lostpointercapture'])cv.addEventListener(evt,e=>{if(pointer===e.pointerId)cancel()});
 for(let j=0;j<2;j++)$('b'+j).onclick=()=>{audio.unlock();scene.toggle(j);wake()};
 $('action').onclick=act;$('again').onclick=reload;
 document.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
   const key=e.key.toLowerCase(),s=scene.read();
   if(key==='r')reset();
   else if(key==='m')audio.mute();
   else if(key==='h'){clean=!clean;wake()}
   else if(key==='escape'){if(pointer!==null)cancel();else if(clean){clean=false;wake()}else if(s.flight)reload()}
   else if((key==='1'||key==='2')&&s.shot==='bed'&&pointer===null){audio.unlock();scene.toggle(Number(key)-1);wake()}
   else if((key===' '||key==='enter')&&(!e.target.matches('button')||e.target===$('action'))){
     e.preventDefault();if(s.shot==='bed'&&!s.n){audio.unlock();scene.toggle(0);wake()}else act();
   }
 });
 addEventListener('blur',cancel);
 addEventListener('resize',size);
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden){cancelAnimationFrame(request);request=0;audio.stop()}
   cancel();
 });
 addEventListener('pagehide',()=>audio.stop());
 size();
}
