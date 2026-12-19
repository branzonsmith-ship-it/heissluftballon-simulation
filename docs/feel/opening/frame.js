// Getrennte Zeichenfunktionen, ein gemeinsames Koordinatensystem.
(function(){
'use strict';
const K=BoardSettings,W=K.width,H=K.height,pi=Math.PI,cl=x=>Math.max(0,Math.min(1,x));
function ramp(a,b,t){let u=cl((t-a)/(b-a));return u*u*(3-2*u)}
const mix=(a,b,f)=>a+(b-a)*f;
function renderKit(canvas,imgs,field,profile) {
 const c=canvas.getContext('2d'),wind=WindStudy.create(field,profile),weather=field(profile);

 const base={c,imgs,K,W,H,pi,cl,ramp,mix,wind,weather};
 const scene={...base,art:openingArt(base),position:openingFlight(base)};
 const arrival=openingShot(scene),lift=openingLift(scene),pilot=openingPilot(scene,arrival);
 return function draw(mode,t,variant,study,band){
   c.save();c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
   c.lineJoin='round';c.lineCap='round';
   const measure=mode==='lift'?lift(t,variant,study):mode==='wind'?pilot(t,variant,band):arrival(t,variant);
   scene.art.finish();
   c.restore();return measure;
 };
}
globalThis.renderKit=renderKit;
})();
