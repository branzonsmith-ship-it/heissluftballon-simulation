const assert=require('node:assert/strict');
require('../tuning.js');require('./column.js');require('./sonde.js');
const {air,H,Z}=Column,K=SoundingSettings;
const near=(x,y,e)=>assert(Math.abs(x-y)<e,x+' / '+y);
// NASA/TM-2005-213659 Tabelle A1. Geopotentielle km, Kelvin und Pascal.
for(const [km,T,p] of [[0,288.15,101325],[11,216.65,22632.06],[20,216.65,5474.89],
 [32,228.65,868.02],[47,270.65,110.91],[51,270.65,66.94],[71,214.65,3.96]]){
 const z=Z(km*1000),a=air(z);
 near(H(z),km*1000,1e-8);near(a.T,T,1e-7);near(a.p,p,.012);
 if(km>0){
   const b=air(z-.01),c=air(z+.01);
   near((b.p-c.p)/.02,a.g*a.rho,1e-6);
   near(c.T,b.T,.001);
 }
}
near(air(86000).rho,6.958e-6,1e-9);near(air(86000).T,186.87,.01);
for(const value of [-1,86001,NaN])assert.throws(()=>air(value),RangeError);
for(let z=50;z<=86000;z+=50){
 const a=air(z),b=air(z-50);
 assert(a.p<b.p&&a.rho<b.rho&&a.rho>0&&a.g<b.g);
}
function run(d,dt,time=K.timeLimit){
 const p=Sonde.release(d,dt);p.tick(time);return p.read();
}
const empty=Sonde.release(K.min);assert.equal(empty.read().result,"");
empty.tick(0);assert.equal(empty.read().result,"ground");
const heavy=run(1.2),slow=run(1.35),ok=run(1.5),early=run(1.7);
assert.equal(heavy.result,'ground');assert.equal(heavy.t,0);
assert.equal(slow.result,'battery');assert.equal(slow.reached,null);
assert(ok.reached>0&&ok.reached<ok.t);assert.equal(ok.result,'burst');
assert.equal(early.reached,null);assert(early.z<ok.z&&early.t<ok.t);
near(early.d,K.diameterLimit,1e-7);near(ok.z,33754,2);
for(const d of [1.31,1.42,1.50,1.56,1.9]){
 const a=run(d,K.step),b=run(d,K.step/2);
 near(a.z,b.z,.2);near(a.t,b.t,.05);assert.equal(a.result,b.result);
 const c=Sonde.release(d);
 for(let i=0;i<7200;i++)c.tick(1);
 near(c.read().z,a.z,.0001);
}
const sea=Sonde.forces(K.site,0,ok.gas);
near(Column.particles(sea.a,20e-9),173.695,.001);
near(Column.particles(ok.a,20e-9),1.709,.001);
// Solange Innen- und Außentemperatur übereinstimmen, bleibt die verdrängte Masse gleich.
near(ok.V*ok.a.rho,sea.V*sea.a.rho,1e-10);
const ceiling=Sonde.ceiling(520,2800,393.15);
near(ceiling,9542.73,.02);near(Sonde.margin(ceiling,520,2800,393.15),0,1e-7);
assert(Sonde.ceiling(545,2800,393.15)<ceiling);
assert.equal(Sonde.ceiling(520,2800,300),null);
console.log('7 Schichten, Druck, Temperatur, Schwere, Auftrieb und Zeitauflösung geprüft.');
