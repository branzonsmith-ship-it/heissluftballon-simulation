const assert=require('node:assert/strict'),start=require('./model.cjs'),K=PassSettings;
const launch=()=>{const p=start();assert(p.press('heat'));return p};
const sim=launch();assert.equal(sim.read().pulse,K.heat);
sim.advance(.15);assert(sim.press('vent'));assert(sim.read().venting);assert(!sim.read().burning);
sim.advance(.1);assert(sim.press('heat'));assert(sim.read().burning);
sim.advance(.6);assert(sim.press('heat'));assert.equal(sim.read().pulse,K.heat);
const f=launch();f.advance(K.heat);const off=f.read();
assert(!off.burning&&off.h<.01&&off.net>0);
f.advance(2);assert(!f.read().grounded);
f.advance(23);assert(f.read().h>2&&f.read().vy>0);
f.advance(16);const landed=f.read();
assert.equal(landed.phase,'rest');assert.equal(landed.landings,1);
assert(landed.x < -30);assert(landed.peak>2&&landed.peak<3);
f.advance(75);assert.deepEqual(f.read(),landed);
f.press('heat');assert.equal(f.read().x,landed.x);assert.equal(f.read().temp,landed.temp);
for(let i=0;i<3;i++){f.advance(1.2);f.press('heat')}
f.advance(5);assert(!f.read().grounded&&f.read().x<landed.x);
// Die Physik hinter beiden Kurven muss einschließlich der horizontalen Bewegung stimmen.
for(const impulse of [null,.5,4,10,20,25,30,39,44]){
 const a=launch(),before=a.read(),course=a.trace(impulse);
 assert.deepEqual(a.read(),before);
 if(impulse!==null){
   assert.equal(a.schedule(impulse),course.fired);
   if(impulse===44)assert(!course.fired);
 }
 let prev=0;
 for(const {t,h,x} of course.points){
   a.advance(t-prev);prev=t;assert.equal(a.read().h,h);assert.equal(a.read().x,x);
 }
 assert.equal(a.read().scheduled,null);
}
const p=launch();assert(p.schedule(12));assert(p.schedule(14));assert(p.schedule(null));
p.advance(20);assert.equal(p.read().ignitions,1);
const direct=launch(),planned=launch();
planned.schedule(13.5);
for(const a of [direct,planned])a.advance(13.5);
direct.press('heat');
for(const a of [direct,planned])a.advance(40);
assert.deepEqual(direct.read(),planned.read());
const stopped=launch();stopped.schedule(37);stopped.advance(5);stopped.press('vent');stopped.advance(50);
assert.equal(stopped.read().ignitions,1);assert.equal(stopped.read().phase,'rest');
assert.equal(stopped.read().scheduled,null);
function high(rate){
 const p=launch();
 for(let j=0;j<125*rate;j++){
   if(j&&j<7*rate&&j%rate===0)p.press('heat');
   p.advance(1/rate);
 }
 return p.read();
}
const tall=high(15);assert(tall.peak>100&&tall.phase==='live'&&tall.x < -50);
for(const rate of [30,60,120])assert.deepEqual(high(rate),tall);
console.log('Durchgängiger Handflug, unmittelbare Ventilwechsel, erneutes Abheben, Gegenproben und exakte Vorhersagen bei 15–120 Hz.');
const replay=launch();
replay.advance(46);
const trip=replay.lastFlight(),rest=replay.read();
assert.equal(trip.heat,K.heat);assert.equal(trip.duration,rest.time);
assert.equal(trip.points[0].t,0);assert(trip.points[0].burning);
assert(!trip.points.at(-1).burning);assert.equal(trip.points.at(-1).x,rest.x);
assert(trip.points.some(f=>f.net<0&&f.vy>.1));
for(const p of trip.points)assert(p.t<=trip.duration);
replay.trace(10);assert.deepEqual(replay.read(),rest);
replay.press('heat');replay.advance(2);assert.equal(replay.lastFlight(),trip);
for(let j=0;j<3;j++){replay.press('heat');replay.advance(1.2)}
replay.advance(180);
assert.equal(replay.read().landings,2);
assert.equal(replay.lastFlight().heat,4*K.heat);
assert.equal(replay.lastFlight().points[0].x,rest.x);
assert.equal(replay.lastFlight().points[0].temp,rest.temp);
const repeat=launch();repeat.advance(.5);repeat.press('heat');repeat.advance(1.05);
repeat.press('vent');repeat.advance(100);
assert.equal(repeat.lastFlight().heat,1.55);
console.log('Aufzeichnung und Flugzustand bleiben beim Nachsehen getrennt.');
