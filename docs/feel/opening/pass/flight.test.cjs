const assert=require('node:assert/strict'),start=require('./model.cjs'),K=PassSettings;
function fly(seq,hz=0){
 const p=start();assert(!p.press('heat'));assert(p.press('start'));assert(!p.press('start'));
 function wait(seconds){
   if(!hz)return p.advance(seconds);
   const frames=Math.floor(seconds*hz);
   for(let j=0;j<frames;j++)p.advance(1/hz);
   p.advance(seconds-frames/hz);
 }
 let at=0;
 for(const n of seq){
   wait(Math.abs(n)-at);at=Math.abs(n);
   assert(p.press(n<0?'vent':'heat'));assert(!p.press('heat'));
 }
 wait(70-at);return p.read();
}
const idle=fly([]),early=fly([8]),late=fly([17]),win=fly([12]);
assert.equal(idle.phase,'landed');assert.equal(idle.wonAt,null);
assert(-idle.x>K.first&&-idle.x<K.goal);
assert.equal(early.phase,'high');assert.equal(early.wonAt,null);
assert.equal(late.phase,'landed');assert.equal(late.wonAt,null);
assert(win.wonAt&&-win.x>K.goal);assert(fly([8,-9]).wonAt);
const course=[12,17,22,28,33.8,42.3,44.9,49],long=fly(course);
assert.equal(long.phase,'complete');assert(long.wonAt<long.time);
for(const fps of [15,30,60,120])assert.deepEqual(fly(course,fps),long);
const p=start();p.press('start');p.advance(7);const a=p.read();p.advance(1);
assert(p.read().x<a.x);assert(p.read().h>a.h);assert.equal(p.read().phase,'flying');
p.advance(4);const prior=p.read();
assert(p.press('heat'));const on=p.read();
assert.equal(on.h,prior.h);assert.equal(on.vy,prior.vy);assert(on.burning);
p.advance(K.forecast/K.rate);
assert(Math.abs(on.forecast-p.read().h)<1e-8);
p.advance(60);const end=p.read();assert(!p.press('heat'));p.advance(1);assert.deepEqual(p.read(),end);
console.log('Boden, Höhe, Rettung, Steigen nach Brennschluss und Strecke bis '+K.finish+' m bei 15–120 Hz geprüft.');
