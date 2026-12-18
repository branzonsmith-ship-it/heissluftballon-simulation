// Geschlossene Hülle (Mündung als Grundfläche). Keine GPU/DOM-Abhängigkeit.
import assert from 'node:assert/strict';
globalThis.HB={abq:{}};
await import('../game/tuning.js');
await import('../game/envelope.js');
await import('../game/daylight.js');
const {envelope:E,tune:T}=HB.abq;
const K=T.envelope3d, N=K.gores*K.segments;
for(const volume of [1980,2800,3660]) {
  const mesh=E.geometry(volume);
  let prev=0, measured=0;
  for(let i=0;i<=K.rows;i++) {
    let area=0;
    for(let j=0;j<N;j++) {
      const v=mesh.at(i,j),b=mesh.at(i,j+1);
      area+=(v.z*b.x-v.x*b.z)/2;
      assert(Math.abs(Math.hypot(v.nx,v.ny,v.nz)-1)<1e-8);
    }
    if(i>0) measured+=(mesh.at(i,0).y-mesh.at(i-1,0).y)*(area+prev+Math.sqrt(area*prev))/3;
    prev=area;
  }
  assert(Math.abs(volume-measured)<1e-7);
}
let frame;
globalThis.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:im=>{frame=im.data.slice();}
})})};
const draw=(yaw,pitch,fire)=>{E.render(2800,yaw,pitch,fire,T.light);return frame;};
const cold=draw(0,0,0), lit=draw(0,0,1);
const red=im=>im.reduce((s,n,i)=>s+(i%4===0?n:0),0);
assert(red(lit)>red(cold)*1.12);
const dawn=HB.abq.daylight.at({},0,T.light);
const day=HB.abq.daylight.at({},T.daylight.climb,T.light);
assert(dawn.castX<day.castX && day.castX<0 && day.cast>dawn.cast);
E.render(2800,0,0,0,dawn,0);
const before=red(frame);
E.render(2800,0,0,0,dawn,T.daylight.edgeHeight+T.daylight.penumbra);
assert(red(frame)>before, 'Hoch über dem Tal scheint die Sonne zuerst');
E.render(2800,0,0,0,day,0);
assert(red(frame)>before,'Direktes Morgenlicht fehlt');
const right=frame.filter((n,i)=>i%4===0 && (i/4)%K.pixels>K.pixels*.5).reduce((a,b)=>a+b);
assert(right>red(frame)*.5, 'Die Lichtquelle liegt rechts');
const noon=HB.abq.daylight.position(day,(x,y,d)=>({x:110,y:385,k:(1-d)}));
assert.equal(noon.r,T.daylight.radius);
assert.equal(noon.x,110+T.daylight.east-T.daylight.travel);
assert.equal(noon.y,385-T.daylight.start-T.daylight.incline);
assert.equal(HB.abq.daylight.at({},T.daylight.sunrise,T.light).edge,0);
assert.deepEqual(day,HB.abq.daylight.at({},T.daylight.climb,T.light));
assert.notDeepEqual(draw(.2,0,0),cold);
for(const angle of [-.4,-.17,0,.14,.4]) {
  const im=draw(.1,angle,.1);
  assert(im.filter((x,i)=>i%4===3 && x>0).length>K.pixels**2*.3);
  assert(!im.slice(0,K.pixels*4).some(Boolean),'Abgeschnittene Kappe');
}
console.log('Hülle · Volumen, Normalen, Drehung, Licht und Bildgrenzen OK');
