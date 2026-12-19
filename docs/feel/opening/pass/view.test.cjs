const assert=require('node:assert/strict');
require('../tuning.js');require('./view.js');
const K=PassSettings,V=K.lens;
for(const [w,h] of [[320,568],[390,844],[768,1024],[844,390],[1440,900],[2560,1080]]){
 let prev=null,scale;
 for(let d=0;d<=K.finish;d++){
   const m=passFrame(w,h,{x:-d,vx:d?-2:0});
   scale??=m.k;assert.equal(m.k,scale);
   assert(m.farLeft<=0&&m.farLeft+m.farWidth>=w);
   assert(m.slopeLeft<0&&m.sky-m.farWidth*699/2172<=0);
   assert(m.floor-(K.limit+24)*scale>0&&m.floor<h);
   assert(Math.abs(m.ground(-d)-m.u)<1e-8);
   if(prev){
     assert(m.slopeLeft-prev.slopeLeft>m.farLeft-prev.farLeft);
     assert(m.farLeft>=prev.farLeft);
   }
   prev=m;
 }
}
console.log('6 Bildformate über die ganze Strecke geprüft. Keine Zoomfahrt, keine offenen Plattenränder.');
