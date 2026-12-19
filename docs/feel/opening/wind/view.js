'use strict';
// Nur die Messfahrt braucht die zweite Fahne und die Fahrt auf die ganze Sondenspur.
globalThis.openingPilot = function({c,K,W,H,wind,ramp,mix,art},arrival){
 const {ground,truck,stroke,ribbon,oval,ink}=art;
 function pilot(t,variant,band){
   if(t<=6){arrival(t,variant,band);return wind.at(t);}
   const elapsed=t-6,u=ramp(0,1.6,elapsed);
   const y=H*mix(K.floor,.89,u),x=W*mix(K.carX,.54,u);
   const probe=wind.probe(elapsed);
   const follow=H*(K.floor-.125)-3*W/K.fieldWidth;
   const k=(y-H*K.floor+3*W/K.fieldWidth+follow*(.09*(1-Math.exp(-elapsed*3))+.91*elapsed/6))/probe.h;
   ground(t,variant,.02*u);
   truck(x,y,k,t,wind.at(t));
   if(band){
     stroke(ink,1.5,x-16*k,y,x-16*k,y-3*k);
     c.save();c.translate(x-16*k,y);c.scale(k,k);ribbon(0,-3,wind.at(t).wind,t,K.ribbon);c.restore();
   }
   const p=[],limit=Math.ceil(elapsed*60);
   for(let i=0;i<=limit;i++){
     const a=wind.probe(Math.min(elapsed,i/60));p.push(x+a.x*k,y-a.h*k);
   }
   if(limit>0){stroke('#28254277',2.8,...p);stroke('#fff3cd',1.45,...p)}
   const px=x+probe.x*k,py=y-probe.h*k;
   stroke(ink,1,px,py,px,py+18);oval('#65232c',px,py,9,10.5);oval('#fc5028',px+1,py-1,8,9.3);
   oval('#ffb38d',px+4,py-5,2.1,2.9);
   return probe;
 }

 return pilot;
};
