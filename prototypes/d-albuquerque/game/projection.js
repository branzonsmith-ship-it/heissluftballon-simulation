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
  HB.abq.projection={create,lens};
})(globalThis.HB);
