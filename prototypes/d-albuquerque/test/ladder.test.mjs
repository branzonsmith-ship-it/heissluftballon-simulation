import assert from 'node:assert/strict';
import {createWindField} from '../../../wind/index.js';
for(const name of ['state','physics/constants','physics/atmosphere','physics/balloon'])await import('../../../src/'+name+'.js');
for(const name of ['wind','tuning','level','regions','sim','projection','view','hud'])await import('../game/'+name+'.js');
const {sim:S,tune:T,hud,view:V,regions}=HB.abq;
HB.abq.createWindField=createWindField;
let checks=0;
for(const [w,h] of [[960,540],[390,844],[2560,1080],[620,330],[844,390]]) {
  for(const [index,m] of T.mornings.entries()) {
    if(!m.north)continue;
    const g=S.create(regions.morning(index),7);
    for(let i=0;i<8*25;i++)S.frame(g,1/25);
    V.updateCamera(g,w,h,0);
    V.setScene({horizon:h*T.landscape.horizon});
    const scale=hud.geometry(g,w,h,V);
    assert(scale.y-S.BANDS*S.BAND*scale.k>=scale.top-1e-6);
    // Tatsächliche Zeichenbefehle der Leiter. Die zwei Pfeile müssen
    // innerhalb der nutzbaren Fläche in entgegengesetzte Richtungen zeigen.
    const arrows=[];
    const c=new Proxy({translate:(x,y)=>arrows.push({x,y}),rotate:a=>{arrows.at(-1).dx=Math.cos(a);}},
      {get:(target,key)=>target[key]??(()=>{})});
    const view={...g,L:{...g.L,free:true}};
    hud.draw(c,view,w,h,V,null,null,false);
    assert.equal(arrows.length,0,'Die Reise zeigt standardmäßig nur Höhe und Ziel.');
    hud.draw(c,view,w,h,V,null,null,true);
    const visible=arrows.filter(a=>a.y>=scale.top && a.y<=scale.lower);
    assert(visible.some(a=>a.dx<0) && visible.some(a=>a.dx>0),m.date+' '+w+'×'+h);
    for(const z of [0,55,196,265,335,375,520]) {
      g.phase='fly';g.st.balloon.altitude=z;
      V.updateCamera(g,w,h,3);
      const {top,lower,pos,k,y}=hud.geometry(g,w,h,V);
      assert(pos>=top-1e-6 && pos<=lower+1e-6);
      assert(Math.abs((y-pos)/k-z)<1e-6);
      checks++;
    }
  }
}
console.log('Windleiter ·',checks,'Höhenlagen und beide Richtungen im Bild');
