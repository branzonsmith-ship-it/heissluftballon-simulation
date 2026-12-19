// Eine feste Brennweite. Der Korb steigt zunächst frei im Bild, dann folgt ihm die
// Kamera. Die Schatten bleiben an der Bodenebene, der Berghang ist eine ganze Platte.
globalThis.passFrame=function(w,h,f,reduce=false){
 const V=PassSettings.lens,portrait=w<=720&&h>w;
 const k=Math.min(w/V.minSpan,h/V.minHeight),sky=h*(portrait?V.portraitHorizon:V.horizon);
 const seat=w*(portrait?V.portraitSeat:V.seat),base=h*(portrait?V.portraitFloor:V.floor);
 const free=h*V.climb/k;
 const eye=f.h-free*(1-Math.exp(-f.h/free));
 const dx=f.x-(reduce?0:f.vx*V.lag),u=seat+(f.x-dx)*k;
 const farWidth=Math.max(w*V.farCover,(sky+V.skyMargin*h)*2172/699+4);
 const slopeWidth=Math.min(V.maxWidth*w,Math.max(h*V.foreground,w*V.minWidth));
 const floor=base+eye*k;
 // Die beiden Ausschnitte stammen vom selben Salzrand. Seine Naht darf sich nie öffnen.
 const edge=sky+Math.min(V.skyMargin*h,eye*k/V.farDepth);
 return {w,h,k,dx,u,seat,sky,floor,eye,farWidth,slopeWidth,
   farLeft:(w-farWidth)*.5-dx*k/V.farDepth,
   slopeLeft:Math.min(-1,V.peakX*w-slopeWidth*V.peakUV)-dx*k/V.slopeDepth,
   farY:edge,slopeY:edge,
   ground:(x,z=1)=>seat+(x-dx)*k*z,level:z=>sky+(floor-sky)*z};
};

globalThis.passView=function(canvas,imgs,field){
 const K=PassSettings,V=K.lens,S=K.silk,D=K.dial,R=RidgeSettings,L=RiseSettings.light;
 const c=canvas.getContext('2d',{alpha:false});
 const {line,poly,rect,local,grad,rand}=openingTools(c),grain=openingPaper(c),inside=domeView(c);
 const salt=Array.from({length:V.fieldMarks},(_,i)=>({
   x:rand(),z:.01+1.85*rand()**1.45,len:.02+rand()**4*1.35,light:i%3===0,
 }));
 let w,h,pixel,frame;
 // Eine Fahne steht auf dem Boden. Am Korb zählt dieselbe Luft relativ zum Korb.
 function silk(x,y,k,speed,t,scale=1){
   const ratio=Math.min(1,Math.abs(speed)/S.relative),dir=Math.sign(speed);
   const length=S.width*scale,theta=dir*ratio*Math.PI*.48,span=Math.sin(theta);
   const A=[],B=[];
   for(let j=0;j<=S.folds;j++){
     const v=j/S.folds,wr=Math.sin(v*8-t*S.flutter)+.37*Math.sin(v*17-t*S.flutter*1.6);
     const xx=v*length*span,yy=v*length*Math.cos(theta)+ratio*scale*v*(.1*wr+.14*v);
     const half=.5*S.band*scale;
     A.push([xx+half*Math.cos(theta),yy-half*span]);
     B.push([xx-half*Math.cos(theta),yy+half*span]);
   }
   local(x,y,0,()=>{
     c.scale(k,k);
     poly(S.red,...A.flat(),...[...B].reverse().flat());
     for(let i=1;i<A.length;i++){
       const shade=Math.sin(i/S.folds*8-t*S.flutter)*ratio;
       c.globalAlpha=.72*Math.abs(shade);
       poly(shade>0?S.dark:S.lit,...A[i-1],...B[i-1],...B[i],...A[i]);
     }
     c.globalAlpha=1;
     line('#ffaf63',.047,...A.flat());
     poly('#ffedbf',...A[2],...A[3],...B[3],...B[2]);
   });
 }
 function landscape(f,reduce){
   const m=frame,{k,sky,floor,dx}=m;
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
   rect(grad(0,sky,0,h,'#f1c099','#ffebce','#ffebc7','#f6cc9d'),0,sky-3,w,h-sky+4);
   function plate(img,x,width,bottom){
     // An der Bildgrenze treffen identische Randpixel zusammen. Keine Lücke bei Windumkehr.
     const height=width*img.height/img.width;
     if(bottom-height>h)return;
     const first=Math.floor(-x/width);
     for(let i=first;x+i*width<w;i++){
       const l=x+i*width,r=l+width;
       c.save();c.translate(i%2?r:l,bottom);c.scale(i%2?-1:1,1);
       c.drawImage(img,0,-height,width,height);
       // Ein Randpixel überbrückt die Teildeckung beim Spiegeln.
       if(first!==i)c.drawImage(img,i%2?img.width-1:0,0,1,img.height,i%2?width-1: -1,-height,2,height);
       c.restore();
     }
   }
   plate(imgs.mesas,m.farLeft,m.farWidth,m.farY);
   plate(imgs.flanke,m.slopeLeft,m.slopeWidth,m.slopeY);
   // Auf der Ebene legen nahe Salzkrusten im selben Zeitraum den längeren Weg zurück.
   c.globalAlpha=V.saltContrast;
   for(const g of salt){
     const yy=m.level(g.z);
     if(yy>h||yy<m.farY)continue;
     const xx=((w+50)*g.x-dx*k*g.z)%(w+50);
     rect(g.light?'#fffef1':'#98532d',xx<0?xx+w+25:xx-25,yy,.6+g.len*k*g.z,.35+g.z*.45);
   }
   c.globalAlpha=1;
   const t=reduce?0:f.time;
   const origin=Math.round((dx+S.first)/S.spacing);
   for(let i=origin-1;i<=origin+1;i++){
     const post=i*S.spacing-S.first,z=S.plane,p=k*z;
     const x=m.ground(post,z),y=m.level(z),rise=S.mast*p;
     if(y-rise>h||x<-4*p||x>w+rise*L.shadow)continue;
     const u=field.wind(post,S.mast,HB.abq.tune.wind.hour*3600+f.time).u;
     line('#42213d',Math.max(1,p*.074),x,y,x-rise*L.shadow,y-rise*L.angle);
     line('#351e2b',Math.max(1,p*.088),x,y,x,y-rise);
     line('#f39b67',p*.04,x+.04*p,y,x+.04*p,y-rise);
     silk(x,y-rise,p,u,t);
   }
   return m;
 }
 const exterior=launchView(c,imgs,landscape);
 function dial(f){
   const {k,floor,u}=frame;
   const x=u+Math.max(D.minGap,k*D.offset),y=floor-f.h*k;
   const size=Math.max(12,Math.min(18,w*.023,h*.021));
   const ink=D.ink,digits=f.h<10?1:0;
   const label=f.h>0&&f.h<.05?'< 0,1 m':f.h.toFixed(digits).replace('.',',')+' m';
   c.save();
   c.font='500 '+size+'px "Helvetica Neue",Arial,sans-serif';
   c.textBaseline='middle';c.fillStyle=ink;c.lineJoin='round';
   const labelX=Math.min(x+12,w-c.measureText(label).width-9);
   c.globalAlpha=.62;
   const top=Math.max(y-k*2.7,y-56),foot=Math.min(floor,y+k*2.7,y+56);
   const stroke=(...coords)=>{
     line('#fff0d6ce',2.55,...coords);line(ink,1,...coords);
   };
   stroke(x,top,x,foot);
   for(let j=Math.max(0,Math.ceil(f.h-2.7));j<=f.h+2.7;j++){
     const yy=floor-j*k;
     if(yy>=top&&yy<=foot)stroke(x,yy,x+4,yy);
   }
   c.globalAlpha=1;stroke(x-6,y,x+7,y);
   if(Math.abs(f.vy)>.035){
     const dy=-Math.sign(f.vy),a=y+dy*13;
     stroke(x-9,y,x-9,a);stroke(x-12,a-dy*3,x-9,a,x-6,a-dy*3);
   }
   c.strokeStyle='#ffebccdc';c.lineWidth=3.1;
   c.strokeText(label,labelX,y);c.fillText(label,labelX,y);c.restore();
 }
 return function render(f,reduce=false,clean=false,cssWidth=canvas.width,cssHeight=canvas.height,wide=false){
   w=cssWidth;h=cssHeight;pixel=canvas.width/w;
   const t=f.time/K.rate;
   const glow=f.burning?L.heat*(1-Math.exp(-(K.heat-f.pulse+HB.abq.tune.clock.step)/L.attack)):
     f.burnEnd?L.heat*Math.exp(-(f.tick-f.burnEnd.tick)*HB.abq.tune.clock.step/L.release):0;
   c.save();
   if(!wide&&t<K.cut){
     const z=Math.max(w/R.width,h/R.height),a=reduce?0:Math.min(1,t/K.cut);
     c.setTransform(pixel*z,0,0,pixel*z,(w-R.width*z)*pixel/2,(h-R.height*z)*pixel/2);
     inside(a*a*(3-2*a),glow,w<h?K.portrait:undefined);grain();
   }else{
     c.setTransform(pixel,0,0,canvas.height/h,0,0);
     frame=passFrame(w,h,f,reduce);exterior(f,glow,reduce);
     const {u,floor,k}=frame;
     silk(u+S.anchor*k,floor-(f.h+2.12)*k,k,f.grounded?f.wind:f.slip,reduce?0:f.time,S.basket);
     grain(V.grain);if(!clean)dial(f);
   }
   c.restore();
 };
};
