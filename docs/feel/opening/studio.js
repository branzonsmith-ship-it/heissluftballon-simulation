// Der Schnittplatz hält nur die Auswahl. Das Flugmodell bekommt keine Schreibzugriffe.
async function launchStudio(createWindField){
'use strict';
const $=id=>document.getElementById(id);
const {names,pictures,briefs,profile}=studioData,K=BoardSettings,cv=$('picture');
const titles=['Regie','Bild','Auftrieb','Wind','Ton'], prompts=[
 'Versteht man ohne Erklärung, warum die kalte Hülle liegen bleibt?',
 'Welcher Hang lässt dem Ballon Raum?',
 'Wie viel trägt der Boden noch?',
 'Hat sich der Wind gedreht?',
 'Wann endet der Brenner, wann beginnt der Flug?'
];
const lines=[
 ['Die Einstellung läuft von der Ankunft bis zur Abdrift.','Regieprobe ohne Spielsteuerung.'],
 ['Wechsle A und B an derselben Stelle. A hält die Senke frei. B stellt den Korb vor den Sandia-Grat.','Beides sind vorhandene Vorlagen. Die Hülle ist eine Formstudie.'],
 ['59 °C in der Hülle, 8 °C draußen. Nimm einen Sack heraus und wiederhole denselben Versuch.','Die Waage misst, was der Boden noch trägt. Die Zeit läuft sechsfach, die Höhenhilfe ist aus.'],
 ['Das Band am Wagen reagiert auf die Luft, die am Wagen vorbeiströmt. Die Sonde zeigt, wie es darüber aussieht.','Am Boden läuft die Fahrt in Echtzeit. Ab dem Halt steigt die Sonde im 8,5-fachen Tempo.'],
 ['Am Ende des Heizstoßes fallen alle Geräusche weg. Der Korb steigt in der Stille.','Synthetische Hörprobe. Eine eigene Tondatei spielt ab Filmsekunde null und bleibt auf diesem Gerät.']
];
const next=[
 'Vergleiche bei gleichem Bild zwei mögliche Zeitpunkte für die erste Spielerhandlung. Wie lässt sich eine einzelne Handbewegung ohne Text verständlich machen?',
 'Prüfe Licht, Silhouette, Bodenhaftung und Pixelbudget am gewählten Standbild. Schlage genau eine Bildänderung vor. Keine Generierung oder Übernahme.',
 'Vergleiche zwei Lasten bei derselben Anfangstemperatur und dokumentiere die vorhergesagte sowie die gemessene Wirkung. Keine Höhenhilfe.',
 'Prüfe mit und ohne das feste Band, ob der Unterschied zwischen Fahrtwind und einer Änderung des Höhenwinds lesbar ist.',
 'Vergleiche den trockenen Tonschnitt mit einer leisen durchgehenden Außenatmosphäre. Kein automatischer Tonstart.'
];
const repo='https://github.com/branzonsmith-ship-it/heissluftballon-simulation';
const address=repo+'/blob/codex/balloon-opening/docs/feel/opening/';
const n=(x,d=1)=>x.toFixed(d).replace('.',','), pad=v=>String(v).padStart(2,'0');
const imgs={},audio=FieldSound.create(),own=new Audio();
let idx=0,mode=names[0],t=0,end=K.run,running=false,audible=false,active=-1;
let variant='A',bags=3,burn=0,study,view,stamp=0,frame,track='',marks=[],quiet=false;
const positions=[0,20.55,0,0,0],storeKey='abq-studie-08-v1';
let notes={};
try{notes=JSON.parse(localStorage.getItem(storeKey)||'{}')||{}}catch{}
function save(){try{localStorage.setItem(storeKey,JSON.stringify(notes))}catch{}}
function button(parent,label,click){
 const e=document.createElement('button');e.textContent=label;e.onclick=click;$(parent).append(e);return e;
}
function pressed(el,x){
 if(el.getAttribute('aria-pressed')!==String(x))el.setAttribute('aria-pressed',String(x));
}
function adjustView(){
 const width=Math.min(3840,Math.max(800,Math.round(cv.getBoundingClientRect().width*(devicePixelRatio||1))));
 if(cv.width!==width){cv.width=width;cv.height=Math.round(K.height*width/K.width)}
 paint();
}
function stopTrack(){audio.stop();own.pause()}
function playTrack(){
 stopTrack();if(!audible||!running||idx===2||idx===3)return;
 if(!track)audio.play(t);
 else if(own.readyState>=1&&t<own.duration){
   own.currentTime=t;own.play().catch(()=>{$('audioNote').textContent='Ton konnte nicht starten.'});
 }
}
function toggleSound(){
 audible=!audible;pressed($('mute'),audible);
 $('mute').textContent=audible?'Ton an':'Ton aus';playTrack();
}
function updatePlay(){
 $('play').innerHTML=running?'<span>Ⅱ</span>Pause':t>=end?'<span>↻</span>Neu':'<span>▶</span>Start';
}
function stop(){running=false;cancelAnimationFrame(frame);stopTrack();updatePlay()}
function tick(now){
 if(!running)return;
 t=Math.max(0,Math.min(end,(now-stamp)/1000));
 paint();if(t>=end)stop();else frame=requestAnimationFrame(tick);
}
function play(){
 if(running){stop();return}
 if(t>=end)t=0;
 running=true;playTrack();stamp=performance.now()-t*1000;updatePlay();
 frame=requestAnimationFrame(tick);
}
function setTime(v,halt=false){
 if(halt)stop();
 t=Math.max(0,Math.min(end,v));stamp=performance.now()-t*1000;
 paint();updatePlay();if(running)playTrack();
}
function setArt(a){
 variant=a;
 for(const b of $('ab').querySelectorAll('button'))pressed(b,b.dataset.id===a);
 paint();
}
function sample(){
 study={...LiftStudy.run({bags,burn}),burn};
 for(const [j,b] of [...$('loads').querySelectorAll('button')].entries())pressed(b,j+1===bags);
 $('scale').textContent=study.mass+' kg beladen · '+n(study.hover)+' °C zum Schweben';
}
function markers(){
 const a=OpeningBeats.map((b,i)=>[b.start,b.label,idx===4?K.listening[i]:K.stills[i]]);
 if(mode==='lift')return [[0,'Ausgangslast',0],[.5,'Nach 3 s',.5],[1.5,'Nach 9 s',1.5],[4.5,'Nach 27 s',4.5],[5,'Nach 30 s',5],[10,'Nach 60 s',10]];
 if(mode==='wind')return [[0,'Fahrt',2.4],[4.75,'Umkehr',4.992],[6,'Halt',6],[7.94,'119 m',7.944],[10.28,'Rückkehr',10.279],[11,'Höhenwind',12]];
 if(mode==='sound')return a.map((e,i)=>[i===0?0:K.listening[i],['Kies','Zurröse','Gebläse','Brenner','Stille','Korb'][i],e[2]]);
 return a;
}
function paint(){
 if(!view)return;
 const m=view(mode,t,variant,study,$('second').checked);
 const current=marks.findLastIndex(([k])=>t+.0001>=k);
 if(current!==active){
   active=current;
   [...$('marks').children].forEach((el,i)=>pressed(el,current===i));
   if(mode==='direction'){
     const beat=OpeningBeats[current];$('question').textContent=beat.label;
     $('action').textContent=beat.action;$('reason').textContent=beat.discovery;
   }
 }
 $('clock').textContent=n(t).padStart(4,'0')+' / '+end+' s';
 $('seek').value=t;$('seek').style.setProperty('--pos',(t/end*100)+'%');
 const read=$('reading');
 if(mode==='lift'){
   read.textContent='Waage '+n(m.ground)+' kg   ·   Höhe '+n(m.h,2)+' m   ·   '+n(m.celsius)+' °C   ·   '+n(m.t)+' s'+(study.landing!==null&&m.t>=study.landing?'   ·   gelandet':'');
 }else if(mode==='wind'){
   const arrow=x=>Math.abs(x)<.04?'–':x>0?'→':'←';
   read.textContent=t<=6?'Luft '+arrow(m.wind)+'   ·   Band '+arrow(m.relative):'Sonde '+n(m.h,0)+' m   ·   Wind '+arrow(m.wind)+'   ·   '+n(Math.abs(m.x),0)+' m '+(m.x<0?'links':'rechts')+' vom Halt';
 }else if(mode==='art'){
   const width=Math.ceil(cv.width*K.reserve),img=variant==='A'?imgs.ridge:imgs.sandia;
   read.textContent=img.width+' px Vorlage   ·   '+width+' px im Bild mit Reserve   ·   '+n(width/img.width,2)+'×';
 }else if(mode==='direction')read.textContent=t<K.stand?'Szenische Skizze':'Flugmodell   ·   doppelte Zeit';
 else read.textContent=track?'Eigene Aufnahme':t>=21&&t<24?'Stille':'Tonentwurf';
}
function switchTo(j){
 stop();positions[idx]=t;
 const wasFilm=idx===0||idx===1;
 idx=j;mode=names[j];active=-1;
 if((location.hash||j>0)&&location.hash!=='#'+mode){try{history.replaceState(null,'','#'+mode)}catch{}}
 end=j===2?K.weightRun:j===3?K.windRun:K.run;
 if(!(wasFilm&&j<2)) t=positions[j];
 $('seek').max=end; $('fallback').hidden=true;$('notes').hidden=true;
 $('feedback').value=notes[mode]||'';
 $('source').href=address+mode+'/SESSION.md';
 $('briefTitle').textContent='Arbeitsblatt öffnen · '+titles[j];
 $('brief').textContent=briefs[j].replace(/^# .*\n/,'').replace(/^## /gm,'').replace(/\*\*|`/g,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/^\|[ |:-]+\|\n/gm,'').replace(/^\| | \|$/gm,'').replace(/ \| /g,'   ·   ').trim();
 $('handoff').open=false;$('review').open=false;
 $('review').hidden=idx!==1;
 $('liftInputs').hidden=j!==2;$('windInputs').hidden=j!==3;$('soundInputs').hidden=j!==4;
 $('mute').hidden=j===2||j===3;
 [...$('tabs').children].forEach((b,i)=>pressed(b,i===j));
 $('topic').textContent=pad(j+1)+'   /   '+titles[j];
 $('question').textContent=prompts[j];
 $('action').textContent=lines[j][0];$('reason').textContent=lines[j][1];
 marks=markers();$('marks').replaceChildren();$('marks').style.setProperty('--n',marks.length);
 marks.forEach(([s,name,to],i)=>{
    const b=button('marks',name,()=>setTime(to,true));
    const mark=document.createElement('small');mark.textContent=pad(i+1);b.prepend(mark);
 });
 paint();updatePlay();
}

function clean(){
 quiet=!quiet;$('studio').dataset.plain=quiet?'yes':'no';$('restore').hidden=!quiet;adjustView();
}
function shots(){
 const choices={'Landschaft':['Offen','A · Flanke','B · Sandia','Neu denken'],'Wagen':['Offen','Behalten','Überarbeiten'],'Hülle':['Offen','Behalten','Überarbeiten'],'Gesamtbild':['Offen','Behalten','Überarbeiten']};
 for(const [name,opts] of Object.entries(choices)){
   const wrap=document.createElement('label'),select=document.createElement('select');
   wrap.textContent=name;wrap.append(select);
   for(const a of opts)select.add(new Option(a,a));
   select.value=notes[name]||'Offen';
   select.onchange=()=>{notes[name]=select.value;save()};
   $('votes').append(wrap);
 }
}
function brief(){
 const folder='docs/feel/opening/'+mode+'/';
 const choices=['Landschaft','Wagen','Hülle','Gesamtbild'].map(k=>k+' – '+(notes[k]||'offen')).join('\n');
 return ['Schnack · Heißluftballon · '+titles[idx]+' · Studie 08',
   repo+'   codex/balloon-opening',
   'Lies CLAUDE.md, docs/feel/opening/README.md und '+folder+'SESSION.md.',
   'Nur '+folder+' bearbeiten. Eigener Zweig von codex/balloon-opening. Jeden sinnvollen Schritt mit Prüfergebnis committen und pushen. Die Hauptsitzung verbindet die Teile.',
   'Für deine Probe erzeugst du mit node docs/feel/opening/build.cjs deine eigene Offline-Datei. Nutze den direkten Einstieg über #'+mode+'.',
   'Referenz 07, Spielcode und andere Prototypen bleiben unverändert. Kein verstecktes Steuern. Keine Bildgenerierung, Hochskalierung oder Übernahme ohne Schnacks ausdrückliche Freigabe.',
   'Aktuelle Probe bei '+n(t,2)+' s · Motiv '+variant+' · '+marks[active][1]+
    (mode==='lift'?' · '+bags+' Säcke · Brenndauer '+n(burn)+' s':mode==='wind'?(' · Vergleichsband '+($('second').checked?'an':'aus')):''),
   'Vormerkungen, keine Freigaben',choices,notes[mode]?'Regienotiz\n'+notes[mode]:'Nächster Versuch\n'+next[idx],
   'Zeig beim nächsten Vergleich den gleichen Einsatz mit nur einer Änderung. Notiere Wirkung, Prüfweg und nächste Entscheidung im Sitzungsblatt.',
   briefs[idx]].join('\n\n');
}
try{
 await Promise.all(Object.entries(pictures).map(async([k,url])=>{const img=new Image();img.src=url;await img.decode();imgs[k]=img}));
 view=renderKit(cv,imgs,createWindField,profile);
}catch(err){$('action').textContent='Bildmaterial konnte nicht geladen werden.';throw err}
titles.forEach((v,i)=>{
 const b=button('tabs',v,()=>switchTo(i));const mark=document.createElement('span');mark.textContent=pad(i+1);b.prepend(mark);
});
for(let i=1;i<=3;i++)button('loads',i+' × 15 kg',()=>{bags=i;sample();setTime(0,true)});
$('pulse').onchange=()=>{burn=Number($('pulse').value);sample();setTime(0,true)};
$('second').onchange=paint;
$('play').onclick=cv.onclick=play;
$('mute').onclick=toggleSound;
$('seek').oninput=e=>setTime(+e.target.value,true);
$('plain').onclick=$('restore').onclick=clean;
for(const b of $('ab').querySelectorAll('button'))b.onclick=()=>setArt(b.dataset.id);
$('note').onclick=()=>{$('notes').hidden=!$('notes').hidden;if(!$('notes').hidden)$('feedback').focus()};
$('feedback').oninput=()=>{notes[mode]=$('feedback').value;save()};
$('copy').onclick=async()=>{
 const txt=brief();$('text').value=txt;
 try{
   await navigator.clipboard.writeText(txt);$('copy').textContent='Kopiert';$('fallback').hidden=true;
   setTimeout(()=>$('copy').textContent='Briefing kopieren',1800);
 }catch{$('fallback').hidden=false;$('text').focus();$('text').select()}
};
function resetTrack(){
 stop();if(track)URL.revokeObjectURL(track);track='';own.removeAttribute('src');$('original').hidden=true;
 $('audioNote').textContent='';paint();
}
$('original').onclick=()=>{resetTrack();$('track').value=''};
$('track').onchange=()=>{
 const file=$('track').files[0];if(!file)return;
 resetTrack();track=URL.createObjectURL(file);own.src=track;$('original').hidden=false;
 own.onerror=()=>{if(track){resetTrack();$('audioNote').textContent='Format nicht lesbar.'}};
 own.onloadedmetadata=()=>{$('audioNote').textContent=n(own.duration)+' s · lokal';if(!audible)toggleSound();setTime(0,true)};
};
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,select'))return;
 const k=e.key.toLowerCase();
 if(k==='h'||(quiet&&k==='escape'))clean();
 else if(k==='a'||k==='b')setArt(k.toUpperCase());
 else if(k===' '&&!e.repeat&&!e.target.matches('button')){e.preventDefault();play()}
 else if(k==='arrowleft'||k==='arrowright'){e.preventDefault();setTime(t+(k==='arrowleft'?-1:1)*(e.shiftKey?1:.1),true)}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
addEventListener('pagehide',stop);addEventListener('resize',adjustView);
shots();sample();switchTo(Math.max(0,names.indexOf(location.hash.slice(1))));adjustView();
addEventListener('hashchange',()=>switchTo(Math.max(0,names.indexOf(location.hash.slice(1)))));
$('play').disabled=false;
}
