// U.S. Standard Atmosphere 1976, Teil 1, Gl. 18, 19, 23, 33, 33a. Angaben in SI.
// Idealisierte trockene Ruheatmosphäre. Kein Wetterbericht.
// Druck und Dichte verwenden die Molekularskalentemperatur, nicht T nach Tabelle 8.
(function(){
 'use strict';
 const re=6356766,g0=9.80665,R=8314.32/28.9644;
 const edges=[0,11000,20000,32000,47000,51000,71000,84852];
 const lapse=[-.0065,0,.001,.0028,0,-.0028,-.002];
 // Tabelle 8, Abweichung M/M0 in Millionsteln bei 80–86 km, Schrittweite 500 m.
 const ppm=[0,4,11,29,59,91,130,171,214,259,306,359,421];
 const H=z=>z*re/(re+z),Z=h=>h*re/(re-h);
 function layer(a,h){
   const dh=h-a.h,t=a.t+a.l*dh;
   const scale=a.l===0?dh/a.t:Math.log1p(a.l*dh/a.t)/a.l;
   return {h,t,p:a.p*Math.exp(-g0*scale/R)};
 }
 const bases=[{h:0,t:288.15,p:101325,l:lapse[0]}];
 for(let i=1;i<lapse.length;i++)bases.push({...layer(bases[i-1],edges[i]),l:lapse[i]});
 function air(z){
   if(!Number.isFinite(z)||z<0||z>86000)throw RangeError('Höhe außerhalb von 0 bis 86 000 m');
   const h=Math.min(H(z),edges.at(-1));
   let i=0;
   while(i+1<bases.length&&h>=bases[i+1].h)i++;
   const {t,p}=layer(bases[i],h);
   const u=Math.max(0,(z-80000)/500),j=Math.min(11,Math.floor(u));
   const kinetic=t*(1-1e-6*(ppm[j]+(ppm[j+1]-ppm[j])*(u-j)));
   return {z,h,p,T:kinetic,rho:p/(R*t),g:g0*(re/(re+z))**2,layer:i};
 }
 // Mittlere Teilchenzahl, ideales Gas. Die Kantenlänge kommt in Metern.
 function particles(a,edge){return a.p*edge**3/(1.380649e-23*a.T)}
 globalThis.Column={air,Z,H,R,particles};
})();
