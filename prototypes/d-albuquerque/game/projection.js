// Eine waagerechte Kamera. Der Boden läuft für alle Ebenen in dieselbe Fluchtlinie.
// depth ist der Parallaxenverlust beim normalen Flugmaßstab. Beim Rückzug bleibt
// der Abstand zwischen den Weltebenen in Metern fest, nur die Kamera fährt zurück.
(function(HB) {
  'use strict';
  const K=HB.abq.tune.camera;
  function lens(w,h) {
    return Math.min(h/K.height,Math.max(w,h*K.aspect)/K.width);
  }
  function create(w,h,zoom,horizon,world) {
    const center=w*.5, normal=lens(w,h);
    const ratios=new Map();
    function factor(depth) {
      if(!ratios.has(depth))ratios.set(depth,(1-depth)/(1-depth+depth*zoom/normal));
      return ratios.get(depth);
    }
    function project(x,height,depth=0) {
      const p=world(x,height,0);
      if(!depth)return p;
      const r=factor(depth);
      return {x:center+(p.x-center)*r, y:horizon+(p.y-horizon)*r, k:p.k*r};
    }
    return {project,normal};
  }
  // Schnitt einer Strömungs- oder Uferlinie mit der Bodenebene.
  // Weltkoordinaten vor der Projektion abtasten, damit die Bögen beim Kamerazug
  // nicht um das Bildzentrum gedehnt werden.
  function bank(project,depth,width,period,fn,step,offset=0) {
    const p=project(0,0,depth),samples=[];
    const first=Math.floor(((-width-p.x)/p.k-offset)/step);
    const last=Math.ceil(((2*width-p.x)/p.k-offset)/step);
    for(let i=first;i<=last;i++) {
      const x=i*step+offset;
      const d=Math.min(.99,Math.max(.01,depth+fn(x/period)));
      samples.push(project(x,0,d));
    }
    return samples;
  }
  HB.abq.projection={create,lens,bank};
})(globalThis.HB);
