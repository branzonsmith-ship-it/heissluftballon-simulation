// Vertikaler Versuch. Geschlossenes Helium im thermischen und mechanischen
// Gleichgewicht mit der Umgebung. Kugel, konstanter Cd, ruhende Außenluft.
(function(){
 'use strict';
 const {air}=Column,K=SoundingSettings,RHe=8314.32/4.002602;
 const volume=d=>Math.PI/6*d*d*d;
 const start=air(K.site);
 function fill(d){
   if(!Number.isFinite(d)||d<K.min||d>K.max)throw RangeError('Startdurchmesser');
   return start.p*volume(d)/(RHe*start.T);
 }
 function forces(z,v,gas){
   const a=air(z),V=gas*RHe*a.T/a.p,d=Math.cbrt(V*6/Math.PI);
   const m=gas+K.instrument,displaced=a.rho*V,free=displaced-m;
   const drag=.5*a.rho*K.drag*(Math.PI*d*d/4)*v*Math.abs(v);
   return {gas,d,V,free,a,acc:(a.g*free-drag)/(m+K.massFactor*displaced)};
 }
 // Dieselben Volumen- und Temperaturgrenzen wie bei der Fahrt, aber in der
 // Standardatmosphäre. Statisches Kräftegleichgewicht, keine erreichbare Flugbahn.
 function margin(z,kg,volume,temp){
   const a=air(z);
   return volume*(a.rho-a.p/(Column.R*temp))-kg;
 }
 function ceiling(kg,volume,temp){
   const f=z=>margin(z,kg,volume,temp);
   if(f(K.site)<0)return null;
   let lo=K.site,hi=lo;
   while(hi<86000&&f(hi)>=0){lo=hi;hi=Math.min(hi+100,86000)}
   if(f(hi)>=0)return Infinity;
   for(let i=0;i<42;i++){const m=(lo+hi)/2;if(f(m)>=0)lo=m;else hi=m}
   return (lo+hi)/2;
 }
 function release(d,step=K.step){
   if(!(step>0&&step<=1))throw RangeError('Zeitschritt');
   const gas=fill(d);
   let z=K.site,v=0,t=0,reserve=0,result='',reached=null,cur=forces(z,v,gas);
   // Mittelpunktsverfahren mit festem Zeitschritt, Ereignisse innerhalb des Schrittes.
   function next(dt){
     const u=v+cur.acc*dt/2;
     const a=forces(z+v*dt/2,u,gas);
     let nz=z+u*dt,nv=v+a.acc*dt,end=forces(nz,nv,gas);
     if(end.d>=K.diameterLimit){
       let lo=0,hi=1;
       for(let j=0;j<28;j++){
         const f=(lo+hi)/2;
         if(forces(z+(nz-z)*f,v+(nv-v)*f,gas).d>=K.diameterLimit)hi=f;else lo=f;
       }
       nz=z+(nz-z)*hi;nv=v+(nv-v)*hi;dt*=hi;end=forces(nz,nv,gas);result='burst';
     }
     if(z<K.goal&&nz>=K.goal)reached=t+dt*(K.goal-z)/(nz-z);
     t+=dt;z=nz;v=nv;cur=end;
     if(!result&&t>=K.timeLimit-1e-8)result='battery';
   }
   function tick(seconds){
     if(!Number.isFinite(seconds)||seconds<0)throw RangeError('Zeit');
     if(!result&&t===0&&cur.free<=0)result='ground';
     reserve+=seconds;
     while(!result){
       const dt=Math.min(step,K.timeLimit-t);
       if(reserve+1e-8<dt)break;
       next(dt);reserve-=dt;
     }
   }
   return {tick,read:()=>({z,v,t,result,reached,...cur})};
 }
 globalThis.Sonde={fill,forces,margin,ceiling,release};
})();
