// Zwei feste Brennweiten. Die Totale bleibt ab dem Schnitt auf dem Stativ.
globalThis.openingField=function(c,imgs){
 const K=TakeSettings,C=K.camera,W=K.width,H=K.height,pi=Math.PI;
 const kit=openingTools(c),{rect,paint,ellipse,line,poly,grad,local}=kit;
 const ink='#161528',shade='#21192f',light='#ffbd60';
 const art=openingArt({c,imgs,K:BoardSettings,W,H,cl:u=>Math.min(1,Math.max(0,u))});
 const sun={side:1,run:C.longShadow,warmth:C.light};
 // Schatten aus genau den Querschnitten der räumlichen Hülle.
 const mesh=HB.abq.envelope.geometry(HB.abq.level.volume);
 const outline=[];
 for(const a of [-1,1]){
   const rings=a<0?mesh.rings:[...mesh.rings].reverse();
   for(const ring of rings)outline.push(-C.longShadow*ring.h,a*ring.r*mesh.factor*C.foreshortening);
 }
 let plate;
 function desert(offset){
   const y=C.horizon*H,w=C.mountain*W,h=w*700/imgs.ridge.width;
   c.drawImage(imgs.ridge,0,0,imgs.ridge.width,700,(W-w)*.5-offset*C.skyRate,y-h,w,h+.7);
   rect(grad(0,y,0,H,'#facdac','#ffe5bb','#fff0ce','#ffdda4'),0,y,W,H-y);
   const {rand}=openingTools(c);
   for(let i=0;i<1220;i++){
     const d=rand()**1.7;
     const x=((rand()*(W+100)-offset*d*(1-C.horizon)/(C.ground-C.horizon)+2*(W+100))%(W+100))-50;
     rect(i%3?'#98523924':'#ffffff81',x,y+d*(H-y),.32+rand()**4*d*32,.36+d*.8);
   }
   for(let i=0;i<5;i++){
     const d=.02+.016*i;
     rect(i%2?'#fff5cd90':'#c5744634',0,y+d*H,W,.4+i*.1);
   }
 }
 function figure(x,y,s,coat,face,lean,ground=true){
   local(x,y,0,()=>{
     c.scale(s,s);
     if(ground)poly(shade,-.18,.016,.25,0,-.7,-.14,-3.3,-.25,-3.49,-.21);
     c.scale(face,1);
     // Zwei getrennte Silhouetten, Mütze und heller Kragen.
     paint(ink,'M-.145 -.9 L.137 -.91 .168 -.61 .24 -.081 .32 -.042 .312 0 .11 0 .015 -.55 -.032 -.68 -.12 -.35 -.204 -.068 -.13 -.011 -.276 0 -.304 -.1 -.226 -.55Z');
     local(0,-.79,lean,()=>{
       paint(coat,'M-.236 .074 Q-.2 -.22 -.231 -.506 Q-.23 -.676 -.058 -.698 L.073 -.716 Q.202 -.664 .227 -.491 L.185 -.227 .208 .043Z');
       line('#e88033',.036,.14,-.664,.187,-.414,.138,-.308);
       ellipse('#261821',.017,-.839,.135,.17);
       poly('#de8032',.135,-.85,.173,-.773,.121,-.773,.107,-.692,.074,-.716);
       poly(ink,-.145,-.803,-.12,-.98,.074,-1.013,.16,-.913,.273,-.883,.1,-.853);
       line(ink,.115,-.094,-.533,-.018,-.268,.252,-.29);
       line('#d57839',.041,.213,-.28,.306,-.312);
     });
   });
 }
 function balloon(s,k,x,floor){
   const b=s.flight,alt=b.h;
   const D=HB.abq.tune.envelope3d,h=HB.abq.tune.world.envelope;
   const throat=D.mouth,fire=s.glow*K.glow;
   const cloth=HB.abq.envelope.render(HB.abq.level.volume,C.yaw,0,fire,sun,alt);
   // Ein einziger, nach links fallender Schatten. Sein schmalstes Ende gehört zum Korb.
   local(x,floor,0,()=>{
     c.scale(k,k);
     c.save();c.translate(-alt*C.longShadow,-alt*C.diagonal);c.rotate(Math.atan2(C.diagonal,C.longShadow));
     poly(shade,...outline);
     for(const a of [-1,1])line(shade,.033,-1.7,a*.076,-2.14*C.longShadow,a*.093,-throat*C.longShadow,a*.12);
     line(ink,.132,-2.14*C.longShadow,-.103,-2.14*C.longShadow,.103);
     poly(ink,-.97,.055,1,.05,-1.21,-.12,-3.1,-.125);c.restore();
   });
   local(x,floor-alt*k,0,()=>{
     c.scale(k,k);
     for(const a of [-1,1]){
       line(ink,.053,.91*a,-1.02,1.29*a,-4.13);
       line(ink,.044,.88*a,-1.14,3.55*a,-7.35);
       line(ink,.082,.92*a,-1.14,.795*a,-2.16);
     }
     if(b.burning){
       const length=2.27+(s.quietMotion?0:Math.sin(s.time*K.flutter)*K.flame);
       ellipse('#ff7a0b',0,-2.19-length/2,.346,length/2);
       ellipse('#fff9b7',0,-2.18-length*.36,.158,length*.36);
     }
     c.imageSmoothingQuality='high';c.drawImage(cloth,-D.extent/2,-h-D.margin,D.extent,D.extent);
     figure(-.38,0,1.036,'#14283b',-1,.089,false);
     figure(.355,0,.982,'#a33919',1,-.065,false);
     line(ink,.17,-1,-2.13,1,-2.13);line('#2a1c24',.17,-.41,-2.26,.41,-2.26);
     poly('#442121',-1.045,-1.093,1.045,-1.093,.94,0,-.94,0);
     poly('#e18934',.385,-1.09,1.045,-1.093,.94,0,.36,0);
     for(let v=1;v<6;v++)line('#2f13239c',.037,-.95,-v*.177,.95,-v*.177);
     line('#160f1e',.142,-1.096,-1.117,1.096,-1.117);
     line(light,.049,.52,-1.166,1.017,-1.166);
   });
 }
 return function wide(s){
   const road=s.shot==='drive',k=W/(road?C.road:C.span),floor=H*C.ground;
   const offset=road?s.car.x*C.pan*k:0;
   if(road)desert(offset);
   else if(!plate||plate.width!==c.canvas.width){
     desert(0);
     plate=document.createElement('canvas');
     plate.width=c.canvas.width;plate.height=c.canvas.height;
     plate.getContext('2d').drawImage(c.canvas,0,0);
   }else c.drawImage(plate,0,0,W,H);
   const truckX=W*(road?C.roadStop:C.stop)+s.car.x*k-offset;
   // Mitfahrt und Abheben teilen das Licht. Radwinkel folgen der Weltstrecke.
   const t=road?s.clock:windTime(s);
   art.truck(truckX,floor,k,t,s.car,road);
   if(!road){
     figure(truckX-k*4.04,floor,k,'#28303a',-1,-.055);
     figure(truckX-k*4.91,floor+.37*k,k*1.013,'#972e19',-1,.071);
     balloon(s,k,C.launch*W+s.flight.x*k,floor);
   }
 };
 function windTime(s){return s.quietMotion?s.clock:s.clock+s.time}
};
