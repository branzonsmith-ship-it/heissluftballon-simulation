async function launchTen(createWindField){
 'use strict';
 const $=id=>document.getElementById(id);
 const K=RiseSettings,A=SoundingSettings,stage=$('stage'),cv=$('view'),helium=$('helium');
 const sound=openingFoley(),images={},weather=createWindField(studioData.profile);
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const set=(el,text)=>{if(el.textContent!==text)el.textContent=text};
 const fmt=(n,d=1)=>n.toFixed(d).replace('.',',');
 const km=z=>fmt(z/1000,2)+' km';
 const action=$('verb'),note=$('note'),reset=$('again');
 const tabs=[...document.querySelectorAll('button[data-tab]')];
 try{
   await Promise.all(Object.entries(studioData.pictures).map(([id,url])=>new Promise((resolve,reject)=>{
     const img=images[id]=new Image();img.onload=resolve;img.onerror=()=>reject(Error(id));img.src=url;
   })));
 }catch(err){note.textContent='Bild fehlt · '+err.message;return}
 const lens=takeCamera(cv,images),diagram=probeView(cv,images);
 let mode='',b,playing=false,previous=null,burst=0,pan=0,mouse=null,clean=false,request=0,last=null;
 Object.assign(helium,{min:A.min,max:A.max,step:A.increment,value:A.initial});
 set($('ceiling'),fmt(Sonde.ceiling(Launch.mass(K.tanks),HB.abq.level.volume,HB.physics.constants.MAX_INNER_TEMP),2));
 // Anzahl nach pV = NkT. Die Punktpositionen sind Zeichenhilfen.
 const cube=$('cube').getContext('2d'),rand=openingTools(cube).rand;
 const dots=Array.from({length:200},(_,i)=>[i%14,Math.floor(i/14)]);
 for(let i=dots.length-1;i>0;i--){
   const j=Math.floor(rand()*(i+1));[dots[i],dots[j]]=[dots[j],dots[i]];
 }
 function sample(f){
   const n=Column.particles(f.a,20e-9);
   cube.fillStyle='#192b4d';cube.fillRect(0,0,160,160);
   cube.fillStyle='#fff0c4';
   for(const [x,y] of dots.slice(0,Math.round(n))){
     cube.beginPath();cube.arc(12+x*10.4,11+y*9.8,3.05,0,2*Math.PI);cube.fill();
   }
   set($('population'),fmt(n,1)+' Luftteilchen im Mittel · 20 nm Kantenlänge');
   set($('airMass'),fmt(f.V,1)+' m³ Helium verdrängen '+fmt(f.V*f.a.rho,2)+' kg Luft.');
 }
 function state(name){
   if(stage.dataset.shot!==name)stage.dataset.shot=name;
 }
 function draw(){
   const ridge=mode==='ridge',probe=mode==='sonde',f=b.read();
   action.disabled=false;action.hidden=playing&&!ridge;
   reset.hidden=!probe||!playing;
   $('label').hidden=!probe||playing||!!f.result;
   $('stats').hidden=!probe;
   note.hidden=!$('label').hidden;
   if(probe){
     state(f.result|| (playing?'ascent':'fill'));
     diagram(f,burst,previous,clean);
     if(!$('info').hidden)sample(f);
     set($('diameter'),fmt(+helium.value,2)+' m');
     const zone=f.a.h<11000?'Troposphäre':'Stratosphäre';
     set($('height'),playing||f.result?zone+'   /   '+Math.floor(f.t/60)+' min':'Messziel   /   33 km in 120 min');
     set($('alt'),km(f.z));
     set($('data'),fmt(f.a.p/100,1)+' hPa  ·  Ø '+fmt(f.d,2)+' m');
     let why='';
     if(f.result){
       const success=f.reached!==null;
       why=success?'33 km gemessen. '+(f.result==='burst'?'Hülle gerissen bei '+km(f.z)+'.':'Messzeit vorbei.'):
         f.result==='ground'?'Zu wenig Auftrieb. Das Gerät bleibt am Boden.':
         f.result==='burst'?'Hülle bei '+km(f.z)+' gerissen. Mehr Gas lässt sie früher reißen.':'Batterie leer bei '+km(f.z)+'.';
     }else if(playing)why=f.reached!==null?'33 km gemessen.': 'Messziel 33 km';
     set(note,why);set(action,f.result?'Neu füllen':'Freigeben');
   }else if(ridge){
     state('ridge');lens.render(f,true,pan);
     set(note,'Ziehen oder mit den Pfeiltasten verschieben');set(action,'Mitte');
   }else{
     state(!f.strokes?'inside':f.done?'lifted':f.time/K.rate<K.cut?'fire':'wide');
     lens.render(f,reduce);
     set(note,!f.strokes?'':f.done?'Der Brenner ist aus. Der Korb steigt weiter.':f.burning?'Brenner an':'Brenner aus');
     set(action,f.done?'Noch einmal':'Ein Heizstoß');
   }
 }
 function fit(){
   const box=$('picture').getBoundingClientRect();
   const w=Math.min(K.maxPixels,Math.max(1,Math.round(box.width*devicePixelRatio)));
   const h=Math.round(w*box.height/box.width);
   if(w!==cv.width||h!==cv.height){cv.width=w;cv.height=h}
   draw();
 }
 function fresh(remember=false){
   if(remember&&mode==='sonde'&&b.read().result)previous=b.read().z;
   cancelAnimationFrame(request);request=0;last=null;playing=false;burst=0;pan=0;
   sound.stop();mouse=null;
   b=mode==='sonde'?Sonde.release(+helium.value):Launch.create(K.tanks,weather);
 }
 function select(id){
   mode=id;stage.dataset.mode=mode;fresh();
   $('sample').hidden=id!=='sonde';$('physics').open=id!=='sonde';
   for(const el of tabs)el.setAttribute('aria-pressed',String(el.dataset.tab===mode));
   cv.setAttribute('aria-label',mode==='ridge'?'Kamerafahrt über die Salzebene':
     mode==='sonde'?'Messfahrt eines Wetterballons':'Ein Heizstoß im Inneren der Hülle');
   fit();
 }
 function tick(now){
   request=0;
   if(!playing)return;
   const dt=last===null?0:Math.min((now-last)/1000,mode==='lift'?K.maxFrame:A.frameLimit);last=now;
   b.tick(dt*(mode==='sonde'?A.speedup:1));
   const f=b.read();
   if(f.result==='burst')burst=reduce?1:Math.min(1,burst+dt/A.burstSeconds);
   if(f.done||f.result&&(f.result!=='burst'||burst>=1))playing=false;
   draw();
   if(playing)request=requestAnimationFrame(tick);
 }
 function go(){
   if(playing)return;
   if(mode==='ridge'){pan=0;draw();return}
   if(mode==='sonde'){
     if(b.read().result){fresh(true);draw();helium.focus({preventScroll:true});return}
   }else{
     if(b.read().done)fresh();
     sound.unlock();b.fire();sound.sound('fire');
   }
   playing=true;last=null;request=requestAnimationFrame(tick);
 }
 function turn(v){pan=Math.max(-1,Math.min(1,v));draw()}
 for(const tab of tabs)tab.onclick=()=>select(tab.dataset.tab);
 action.onclick=go;reset.onclick=()=>{fresh();draw()};
 helium.oninput=()=>{fresh();draw()};
 $('about').onclick=()=>{
   $('info').hidden=!$('info').hidden;
   $('about').setAttribute('aria-expanded',String(!$('info').hidden));
   if(!$('info').hidden){
     draw();(mode==='sonde'?$('sample'):$('info')).scrollIntoView({block:'nearest'});
   }
 };
 cv.addEventListener('pointerdown',e=>{
   if(mode==='ridge'){mouse={start:e.clientX,pan,id:e.pointerId};cv.setPointerCapture(e.pointerId)}
   else if(mode==='lift')go();
 });
 cv.addEventListener('pointermove',e=>{
   if(mouse&&mouse.id===e.pointerId)turn(mouse.pan-2*(e.clientX-mouse.start)/cv.clientWidth);
 });
 cv.addEventListener('lostpointercapture',()=>{mouse=null});
 addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return;
   if(e.code==='Space'){e.preventDefault();if(!e.repeat)go();return}
   if(mode==='ridge'&&['ArrowLeft','ArrowRight'].includes(e.code)){
     e.preventDefault();turn(pan+(e.code==='ArrowRight'?.09:-.09));return;
   }
   if(e.repeat)return;
   if(e.code==='KeyR'){fresh(true);draw()}
   if(e.code==='KeyH'){clean=!clean;document.body.classList.toggle('clean',clean);fit()}
   if(e.code==='KeyM')sound.mute();
   if(e.code==='KeyP')select(mode==='ridge'?'lift':'ridge');
   if(e.code==='KeyS')select(mode==='sonde'?'lift':'sonde');
   if(e.code==='Escape'){
     $('info').hidden=true;$('about').setAttribute('aria-expanded','false');
     if(clean){clean=false;document.body.classList.remove('clean');fit()}else select('lift');
   }
 });
 addEventListener('resize',fit);
 document.addEventListener('visibilitychange',()=>{last=null;if(document.hidden)sound.stop()});
 select(location.hash==='#sonde'?'sonde':location.hash==='#berg'?'ridge':'lift');
}
