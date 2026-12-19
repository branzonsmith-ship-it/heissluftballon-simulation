import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createWindField} from '../../../../wind/index.js';
for(const id of ['../../../../src/state','../../../../src/physics/constants','../../../../src/physics/atmosphere','../../../../src/physics/balloon','../../../../prototypes/d-albuquerque/game/wind','../../../../prototypes/d-albuquerque/game/tuning','../../../../prototypes/d-albuquerque/game/level','../tuning','../wind/model','../lift/launch','./cuts'])await import(id+'.js');
const profile=JSON.parse(fs.readFileSync(new URL('../../../../wind/profiles/albuquerque.json',import.meta.url)));
const wind=WindStudy.create(createWindField,profile),weather=createWindField(profile);
const start=()=>createOpening({wind,weather});
test('Nur ein Handgriff setzt die Fahrt in Gang',()=>{
 const t=start();t.tick(12);assert.equal(t.read().shot,'strap');t.action();
 t.tick(1);t.action();assert.equal(t.read().shot,'bed');
 t.begin(375,500);t.pull(650,330);t.end(650,330,true);assert.equal(t.read().n,0);
 t.begin(375,500);t.pull(650,330);t.end(650,330);
 assert.equal(t.read().mass,520);
 t.begin(1225,500);t.end(650,330);
 assert.deepEqual(t.read().bottles.map(b=>b.seat),[0,1]);assert.equal(t.read().mass,545);
 t.tick(.2);t.begin(670,225);t.end(670,225);assert.equal(t.read().mass,520);
 t.action();assert.equal(t.read().shot,'drive');t.tick(6);assert.equal(t.read().shot,'field');
 t.tick(7);assert.equal(t.read().flight.time,0);
 t.action();t.action();assert.equal(t.read().flight.strokes,1);
 t.tick(10);assert.ok(t.read().flight.done);t.reload();assert.equal(t.read().n,1);
 t.action();assert.equal(t.read().flight.strokes,0);t.reset();assert.equal(t.read().n,0);
});
test('Gleiche Vorwärmung und dieselben drei Sekunden Flamme, nur die Last ändert sich',()=>{
 const single=Launch.create(1,weather),both=Launch.create(2,weather);
 assert.equal(single.read().temperature,both.read().temperature);
 assert.throws(()=>Launch.create(0,weather));
 for(let f of [single,both]){f.fire();f.tick(1);assert.equal(f.read().burning,false);f.tick(3)}
 assert.ok(single.read().h>1);assert.equal(both.read().h,0);
 console.log('12 Modellsekunden',single.read().h,both.read().h);
 both.fire();both.tick(8);assert.ok(both.read().h>1);
 single.tick(8);console.log('Schnitt',single.read().x,single.read().h);
});
test('Gleiche Flugbahn bei verschiedener Bildrate',()=>{
 function run(fps){
   const f=Launch.create(1,weather);f.fire();
   for(let i=0;i<5*fps;i++)f.tick(1/fps);
   return f.read();
 }
 assert.deepEqual(run(24),run(144));
});
