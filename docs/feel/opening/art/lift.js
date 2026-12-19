// Ein gemeinsamer Blickpunkt für Boden, Korb, Himmel und Hülle. Keine Zoomfahrt.
globalThis.launchView=function(c,imgs,project){
 const R=RidgeSettings,K=RiseSettings,L=K.light,W=R.width;
 const {line,poly,ellipse,local,grad}=openingTools(c),land=project?null:ridgeView(c,imgs);
 const E=HB.abq.envelope,volume=HB.abq.level.volume,mesh=E.geometry(volume);
 const D=HB.abq.tune.envelope3d,B=HB.abq.tune.world.envelope;
 const sun={side:1,run:L.shadow,warmth:1};
 const shadow=[];
 for(const a of [-1,1])for(const v of a<0?mesh.rings:[...mesh.rings].reverse()){
   shadow.push(-L.shadow*v.h,a*v.r*mesh.factor*L.flatten);
 }
 const shade='#21182e',ink='#171222';
 function original(f,reduce){
   const dx=reduce?0:f.x*R.track,eye=reduce?0:f.h*R.crane;
   const {k,floor}=land.draw(dx,eye);
   return {dx,eye,k,floor,u:R.seat*W+(f.x-dx)*k};
 }
 function outside(f,glow,reduce){
   const {dx,eye,k,floor,u}=(project||original)(f,reduce);
   const pitch=L.pitch-L.lower*(f.h-eye),yaw=L.yaw-L.heading*(f.x-dx);
   const fabric=E.render(volume,yaw,pitch,glow,sun,f.h);
   local(u,floor,0,()=>{
     c.scale(k,k);
     // Projektion des Korbschattens auf das Salz. Er bleibt auf dem Boden.
     local(-L.shadow*f.h,-L.angle*f.h,Math.atan2(L.angle,L.shadow),()=>{
       poly(shade,...shadow);
       for(const a of [-1,1])line(shade,.05,-1.7,a*.089,-2.16*L.shadow,a*.099,-D.mouth*L.shadow,a*.14);
       line(ink,.17,-2.16*L.shadow,-.101,-2.16*L.shadow,.101);
       poly(ink,-1,.06,.97,.05,-1.2,-.12,-3.18,-.116);
     });
     c.translate(0,-f.h);
     for(const a of [-1,1]){
       line(ink,.048,.87*a,-1.1,1.3*a,-4.13);
       line(ink,.033,.82*a,-1.15,3.55*a,-7.35);
       line(ink,.083,.9*a,-1.14,.795*a,-2.16);
     }
     if(f.burning){
       const fire=2.3+(reduce?0:Math.sin(f.time*L.frequency)*L.flicker);
       ellipse('#ff7a0b',0,-2.18-fire/2,.32,fire/2);
       ellipse('#fff9b7',0,-2.18-fire*.36,.16,fire*.36);
     }
     c.drawImage(fabric,-D.extent/2,-B-D.margin,D.extent,D.extent);
     line(ink,.17,-1,-2.13,1,-2.13);line('#2a1c24',.17,-.41,-2.26,.41,-2.26);
     poly(grad(-1,0,.4,0,'#1b1424','#61301c','#4f211b'),-1.045,-1.093,1.045,-1.093,.94,0,-.94,0);
     poly('#e18934',.385,-1.09,1.045,-1.093,.94,0,.36,0);
     for(let v=1;v<6;v++)line('#2f13239c',.037,-.95,-v*.177,.95,-v*.177);
     line(ink,.142,-1.096,-1.117,1.096,-1.117);line('#ffd794',.049,.52,-1.166,1.017,-1.166);
   });
 }
 return outside;
};

globalThis.takeCamera=function(canvas,imgs){
 const K=RiseSettings,L=K.light,R=RidgeSettings,c=canvas.getContext('2d',{alpha:false});
 const exterior=launchView(c,imgs),interior=domeView(c),paper=openingPaper(c),range=ridgeView(c,imgs);
 return {render(f,reduce=false,pan=null){
   c.save();c.setTransform(canvas.width/R.width,0,0,canvas.height/R.height,0,0);
   const t=f.time/K.rate,pulse=K.burnSeconds/K.rate;
   const glow=L.heat*(1-Math.exp(-t/L.attack))*Math.exp(-Math.max(0,t-pulse)/L.release);
   const run=Math.min(1,t/K.opening),advance=run*run*(3-2*run);
   if(pan!==null)range.draw(pan*R.travel);
   else if(t<K.cut)interior(reduce?0:advance,glow);
   else exterior(f,glow,reduce);
   paper(t<K.cut&&pan===null?1:.49);
   c.restore();
 }};
};
