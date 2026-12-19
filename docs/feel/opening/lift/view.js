'use strict';
// Beim Lastvergleich ist nur die Höhe dargestellt. Das Fahrzeug bleibt der feste Bezugspunkt.
globalThis.openingLift = function({c,imgs,K,W,H,wind,cl,mix,art}){
 const {ground,truck,shade,rig,fill,oval,shadow}=art;
 function lift(t,variant,study){
   let sec=Math.min(t*K.liftRate,study.samples.at(-1).t);
   const i=Math.min(study.samples.length-1,Math.floor(sec*10)),sample=study.samples[i],next=study.samples[i+1]||sample;
   const h=mix(sample.h,next.h,cl((sec-sample.t)/(next.t-sample.t||1)));
   // Konstanter Maßstab für die drei Packungen, nach oben erst mit dem Korb schwenken.
   const k=W/92, y=H*K.floor+k*Math.max(0,h-5),x=.59*W;
   c.save();const tilt=Math.max(0,h-5)*k*.28;
   if(tilt>0){
     if(variant==='A'){
       c.drawImage(imgs.ridge,0,0,imgs.ridge.width,1,-W*.042,0,W*K.reserve,tilt+1);
     }else fill('#0e327d',0,0,W,tilt+1);
   }
   c.translate(0,tilt);
   ground(t,variant,0);
   c.restore();
   truck(.76*W,y,k,t+6,wind.at(t+6),false);
   c.save();c.translate(x,y);c.scale(k,k);shade(h,1,1,1);c.restore();
   if(h<1.6)oval(shadow,x-k*K.light*h,y,k*.92,1.9);
   rig(x,y-h*k,k,1,1,1,sec<study.burn?1:0,sec,1);
   return {...sample,h,t:sec};
 }

 return lift;
};
