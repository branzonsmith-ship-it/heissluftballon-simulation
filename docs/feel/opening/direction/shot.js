'use strict';
// Regie führt die Kamera und setzt die Handgriffe. Die Flugbahn kommt aus dem Modell.
globalThis.openingShot = function({c,K,W,H,pi,wind,ramp,mix,position,art}){
 const {ground,truck,shade,person,rig,stroke,oval,poly,ink,shadow,ribbon}=art;
 function arrival(t,variant,compare=false){
   const b=position(t),drive=wind.at(t),near=ramp(0,5.4,t),drift=ramp(24,30,t);
   // Der schmale Ausschnitt macht den Lichtspalt sichtbar. Erst danach mitfahren.
   const k=W/mix(K.openingWidth,K.fieldWidth,near),y=H*K.floor;
   const follow=-(b.x-K.basketX)*drift*.51,zero=W*K.carX+k*follow;
   ground(t,variant,.022*drift-.018*(1-near));
   if(compare){
     let pole=zero-16*k;
     stroke(ink,1.3,pole,y,pole,y-3*k);
     c.save();c.translate(pole,y);c.scale(k,k);ribbon(0,-3,drive.wind,t,K.ribbon);c.restore();
   }
   truck(zero+drive.x*k,y,k,t,drive);
   if(t<6)return;
   const move=ramp(6.09,7.23,t),rot=ramp(16,K.stand,t),fan=ramp(10,15.8,t),roll=ramp(7.6,9.78,t);
   const aboard=ramp(18,K.stand,t),reveal=ramp(6,6.45,t);
   const pos=zero+mix(-2,b.x,move)*k;
   const by=y-k*(b.h+(1-move)*1.31+Math.sin(move*pi)*.47);
   const flame=ramp(16,16.3,t)*(1-ramp(20.96,K.cut,t));
   c.save();c.globalAlpha=reveal;
   if(t<K.stand) {
     const cx=pos-k*(1+roll*(1-rot)*4),crew=1-aboard;
     person(cx,y,k*crew,t*9,1-ramp(9.7,10.22,t),'#243542');
     person(pos+1.6*k,y,k*crew,t*8.6,ramp(7.85,8.2,t),'#803021');
   }
   c.save();c.translate(pos,y);c.scale(k,k);
   shade(b.h,roll,fan,rot);
   poly(shadow,-.75-K.light*b.h,0,.8-K.light*b.h,0,-1.43-K.light*b.h,-.134,-3.04-K.light*b.h,-.132);
   if(t>=10&&t<16){
     c.save();const z=ramp(10,10.22,t)*(1-ramp(15.7,16,t));c.translate(-2.2,-.01);c.scale(z,z);
     poly(ink,-.6,0,-.42,-.9,.35,-.84,.5,0);oval('#e07c27',-.04,-.74,.34,.45);oval(ink,-.04,-.74,.27,.39);c.restore()
   }
   c.restore();
   rig(pos,by,k,rot,fan,roll,flame,t,aboard);
   c.restore();
 }

 return arrival;
};
