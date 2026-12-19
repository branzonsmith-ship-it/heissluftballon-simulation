const assert=require('node:assert/strict');
require('../tuning.js');
require('./material.js');
require('./range.js');
// Ein einziges Bild für beleuchteten Fels und seine Schattenseite.
// Zwischen den Platten ist Bewegung erlaubt, innerhalb der Flanke keine.
const R=RidgeSettings;
const c={createLinearGradient:()=>({addColorStop(){}})};
const scene=ridgeView(c,{mesas:{width:2172,height:699},flanke:{width:1620,height:329}});
let last,base;
for(let i=-100;i<=100;i++){
 const shot=scene.at(i/100*R.travel,(i+100)*.01);
 assert.deepEqual(shot.layers.map(p=>p.id),['mesas','flanke']);
 const [far,m]=shot.layers;
 for(const p of shot.layers){
   assert(p.left<0&&p.top> -700);
   assert(Math.abs(p.top+p.height-shot.sky)<1e-8);
 }
 assert(far.top<=0&&far.left+far.width>=R.width);
 const px=x=>m.left+m.width*x/1620;
 const delta=px(550)-px(395);
 base??=delta;
 assert(Math.abs(delta-base)<1e-8);
 if(last)assert(last.m-m.left>last.far-far.left&&last.far>far.left);
 last={m:m.left,far:far.left};
}
console.log('201 Ansichten, relative Verschiebung von Gipfel und Schatten < 1e-8 px');
