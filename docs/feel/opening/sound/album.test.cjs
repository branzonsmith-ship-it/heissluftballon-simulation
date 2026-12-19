'use strict';
const assert=require('node:assert/strict');
const {places,plan,tracks,cueAt,url}=require('./album.cjs');
globalThis.HB={abq:{}};
require('../../../../prototypes/d-albuquerque/game/tuning.js');
const {places:existing}=HB.abq.tune.regions;
assert.deepEqual(Object.keys(places).filter(p=>p!=='final').sort(),Object.keys(existing).sort());
assert.equal(tracks.length,14);
assert.deepEqual(plan.map(t=>t.number).sort((a,b)=>a-b),Array.from({length:14},(_,i)=>i+1));
assert.equal(new Set(plan.map(url)).size,14);
for(const t of plan){
 assert(places[t.place]&&t.title&&t.cue);
 assert.equal(cueAt(t.place,t.event),t);
 assert(/^[a-zA-Z0-9_-]{11}$/.test(t.video));
 assert(/^\d\d:[0-5]\d$/.test(t.time));
 assert.equal(t.role==='after',[1,3,6,10,13].includes(t.number));
 assert.equal(t.place==='final',t.number===5);
}
assert.equal(cueAt('albuquerque','lift').title,'Another Green World');
assert.equal(cueAt('albuquerque','weather-chosen').title,'Sombre Reptiles');
for(const place of Object.keys(places)){
 assert.equal(cueAt(place,'ground-wind'),null);
 if(place!=='final')assert.equal(cueAt(place,'past-last-field'),null);
}
assert.equal(cueAt('final','lift'),null);
assert.equal(cueAt('final','past-last-field').title,'The Big Ship');
assert.equal(cueAt('final','past-last-field').time,'03:01');
console.log('14 Aufnahmen, drei Orte, ein Finale. Kein Einsatz verrät das Wetter vor der Wahl.');
// Kein Medienabruf im Test. Nur die Zuordnung in einem leeren Arbeitsordner prüfen.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {prepare,filename}=require('./references.cjs');
const player=require('../pass/build.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'album-'));
try{
 const requests=[];
 const fake=(t,file)=>{requests.push(t.number);fs.writeFileSync(file,'Test '+t.number)};
 const gap=prepare(dir,(t,file)=>{if(t.number===7)throw Error('Keine Aufnahme');fake(t,file)});
 assert.deepEqual(gap,['Another Green World']);
 assert(!fs.existsSync(path.join(dir,'Flug.html')));
 assert.equal(requests.length,13);
 assert.deepEqual(prepare(dir,fake),[]);
 assert.equal(requests.length,14);
 assert.equal(fs.readdirSync(path.join(dir,'album')).length,14);
 assert(!filename(cueAt('cappadocia','crest')).includes('/'));
 assert(fs.readFileSync(path.join(dir,'Flug.html'),'utf8')===player(Buffer.from('Test 7').toString('base64')));
 assert.deepEqual(prepare(dir,fake),[]);assert.equal(requests.length,14);
}finally{fs.rmSync(dir,{recursive:true,force:true})}
