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
