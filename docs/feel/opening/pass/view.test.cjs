const assert=require('node:assert/strict');
require('../tuning.js');require('./view.js');
const K=PassSettings,V=K.lens;
for(const [w,h] of [[320,568],[390,844],[768,1024],[844,390],[1440,900],[2560,1080]]){
 const start=passFrame(w,h,{x:0,vx:0,h:0});
 for(const altitude of [0,.5,2.4,6,25,170,700,4000]){
   for(const x of [-5000,-150,-15,0,300,8000]){
     const f={x,h:altitude,vx:Math.sign(x)*3},m=passFrame(w,h,f);
     assert.equal(m.k,start.k);
     assert.equal(m.farY,m.slopeY);
     assert(m.farY-m.farWidth*699/2172<=0);
     assert(m.floor-(altitude+24)*m.k>0&&m.floor-altitude*m.k<=start.floor);
     assert(Math.abs(m.ground(x)-m.u)<1e-8);
     assert(Math.abs(m.level(1)-m.floor)<1e-8);
     assert.equal(passFrame(w,h,f,true).u,m.seat);
     const next=passFrame(w,h,{...f,x:x-1});
     const slope=next.slopeLeft-m.slopeLeft,far=next.farLeft-m.farLeft;
     assert(next.ground(0)-m.ground(0)>slope&&slope>far&&far>0);
     for(const left of [m.farLeft,m.slopeLeft]){
       const width=left===m.farLeft?m.farWidth:m.slopeWidth;
       const first=Math.floor(-left/width);
       assert(left+first*width<=0&&left+(first+1)*width>=0);
     }
   }
 }
}
console.log('Sechs Bildformate, Aufstieg und Windwechsel. Feste Brennweite, geschlossene Bergkante, gestaffelte Bewegung.');
