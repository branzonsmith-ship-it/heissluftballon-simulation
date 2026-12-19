// Sensitivitätsprobe außerhalb des Spiels. Keine Wahrscheinlichkeitsverteilung.
// Aufruf aus dem Stamm mit node docs/feel/opening/air/sweep.cjs
const assert=require('node:assert/strict');
require('../tuning.js');require('./column.js');require('./sonde.js');
const K=SoundingSettings,initial={...K};
const d=Array.from({length:Math.round((K.max-K.min)/K.increment)+1},(_,i)=>+(K.min+i*K.increment).toFixed(2));
const rows=[];
function calculate(instrument,diameterLimit,drag){
 Object.assign(K,{instrument,diameterLimit,drag});
 const runs=d.map(size=>{
   const p=Sonde.release(size);p.tick(K.timeLimit);return p.read();
 });
 const works=d.filter((_,i)=>runs[i].reached!==null);
 const best=runs.reduce((a,b)=>a.z>b.z?a:b);
 return {instrument,diameterLimit,drag,works,highest:Math.round(best.z),
   diameter:d[runs.indexOf(best)],count:works.length};
}
try{
 for(const mass of [.82,.92,1.02])for(const burst of [6.65,7,7.35])for(const cd of [.45,.5,.55]){
   rows.push(calculate(mass,burst,cd));
 }
}finally{Object.assign(K,initial)}
const all=d.filter(size=>rows.every(r=>r.works.includes(size)));
const baseline=rows.find(r=>r.instrument===initial.instrument&&r.diameterLimit===initial.diameterLimit&&r.drag===initial.drag);
assert(baseline.works.includes(1.50)&&!baseline.works.includes(1.70));
const summary={runs:d.length*rows.length,all,baseline,rows};
if(process.argv.includes('--json'))console.log(JSON.stringify(summary,null,2));
else{
 for(const r of rows)console.log(r.instrument,r.diameterLimit,r.drag,' | ',r.works[0]??'-',r.works.at(-1)??'-',r.count,' | ',r.highest,r.diameter);
 console.log('Versuche',summary.runs,'Gemeinsame Füllungen',all);
}
