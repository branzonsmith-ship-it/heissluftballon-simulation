// Numerische Kontrolle der Parallaxe beim Anflug und beim Rückzug.
import {strict as assert} from 'node:assert';
import {project as plane} from '../../../parallax/geometry.js';
globalThis.HB={abq:{}};
await import('../game/tuning.js');
await import('../game/projection.js');
const {projection:P,tune:T}=HB.abq;
let checks=0;
function close(x,y) {assert(Math.abs(x-y)<1e-8, x+' gegen '+y);checks++;}
for(const [w,h] of [[960,540],[390,844],[2560,1080],[620,330]]) {
  const scale=P.lens(w,h),horizon=h*T.landscape.horizon;
  for(const zoom of [1,.93,.8,.67,.5,.36,.15]) {
    const ppm=scale*zoom;
    const projector=(x,alt)=>{
      const view={w,h,anchorY:.5,farScale:.57};
      return P.create(w,h,ppm,horizon,(u,v,d)=>plane(u,v,d,{x,h:alt,zoom:ppm},view)).project;
    };
    const alt=h*.256/ppm;
    const p=projector(0,alt), pan=projector(97,alt+44);
    const ground=p(0,0);
    close(ground.y,h*.756);
    let lastK=Infinity;
    for(const depth of [-.87,-.73,-.52,0,.26,.46,.62,.683,.82,.949]) {
      const base=p(138,0,depth),roof=p(138,260,depth), moved=pan(138,0,depth);
      assert(base.k<lastK);
      lastK=base.k;
      close(base.y,horizon+(ground.y-horizon)*base.k/ppm);
      close(roof.x,base.x);
      close(base.y-roof.y,260*base.k);
      close(moved.x-base.x,-97*base.k);
      close(moved.y-base.y,44*base.k);
      close(1/base.k-1/ppm,depth/((1-depth)*scale));
    }
    for(const row of [...T.landscape.layers,...T.regions.places.cappadocia.scene.layers,T.landscape.crest,...T.regions.places.coast.scene.capes]) {
      const foot=p(row.x,0,row.depth), bank=p(0,0,row.depth);
      close(foot.y,bank.y);
      close(foot.x,bank.x+row.x*bank.k);
      const size=P.place(p,row,{width:800,height:240});
      close(size.height/size.width,.3*(row.crop||1));
      close(size.y,foot.y);
      close(p(row.x+row.width,0,row.depth).x-foot.x,row.width*bank.k);
    }
    const land=T.landscape;
    assert(p(0,0,land.shore).y>p(0,0,land.backshore).y);
  }
}
console.log('Projektion und Fußpunkte',checks,'Prüfungen');
