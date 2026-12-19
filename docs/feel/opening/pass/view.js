// Ein festes Objektiv für die volle Strecke. Horizont und Lot bleiben beim Heizen stehen.
globalThis.passFrame=function(w,h,f,reduce=false){
 const K=PassSettings,V=K.lens;
 const k=Math.min(w/V.minSpan,h/V.minHeight),sky=h*V.horizon,floor=h*V.floor;
 const dx=f.x-(reduce?0:f.vx*V.lag),u=V.seat*w+(f.x-dx)*k;
 const farWidth=Math.max(w*V.farCover,sky*2172/699+4);
 const slopeWidth=Math.min(V.maxWidth*w,Math.max(h*V.foreground,w*V.minWidth));
 const left=Math.min(V.peakX*w-slopeWidth*V.peakUV,-(K.finish+1)*k/V.slopeDepth-3);
 return {w,h,k,dx,u,sky,floor,eye:0,farWidth,slopeWidth,
   farLeft:(w-farWidth)*.5-dx*k/V.farDepth,slopeLeft:left-dx*k/V.slopeDepth,
   ground:x=>V.seat*w+(x-dx)*k};
};

globalThis.passView=function(canvas,imgs,field){
 const K=PassSettings,V=K.lens,S=K.silk,D=K.dial,R=RidgeSettings,L=RiseSettings.light;
 const c=canvas.getContext('2d',{alpha:false});
 const {line,poly,rect,local,grad,rand}=openingTools(c),grain=openingPaper(c),inside=domeView(c);
 const salt=Array.from({length:V.fieldMarks},(_,i)=>({
   x:rand(),z:.01+.99*rand()**1.45,len:.02+rand()**4*1.35,light:i%3===0,
 }));
 const flags=[K.first];
 for(let x=K.goal;x<=K.finish;x+=K.spacing)flags.push(x);
 let w,h,pixel;
 function flag(x,ground,metres,u,t,k){
   const tall=K.limit,ink='#2e1623',a=RiseSettings.light;
   const length=S.width*(metres===K.goal||metres===K.finish?1.32:1);
   const full=Math.min(1,Math.abs(u)/3.2),span=length*(.6+.4*full);
   const wave=(i,j)=>Math.sin(i*9.2-t*S.flutter+metres+j)+.45*Math.sin(i*18-t*S.flutter*1.7-j);
   const A=[],B=[];
   for(let j=0;j<=S.folds;j++){
     const v=j/S.folds,wr=wave(v,.3);
     const xx=Math.sign(u)*span*v*(1-.025*wr),yy=-tall+v*(.14+(1-full)*.52+.108*wave(v,0));
     A.push([xx,yy]);B.push([xx,yy+S.band*(1-.22*v+.09*wr*v)]);
   }
   local(x,ground,0,()=>{
     c.scale(k,k);
     // Die Stoffschatten teilen den Sonnenwinkel der Hülle.
     const shadow=p=>[p[0]+p[1]*a.shadow,p[1]*a.angle];
     line('#36203c',Math.max(.052,1/k),0,0,...shadow(A[0]));
     poly('#38203b',...A.map(shadow).flat(),...B.map(shadow).reverse().flat());
     line(ink,Math.max(.085,1.3/k),0,0,0,-tall-.06);
     line('#e18546',.027,.04,-.05,.04,-tall-.05);
     line(ink,.11,-.18,.01,.16,.01);
     poly(S.red,...A.flat(),...[...B].reverse().flat());
     for(let i=1;i<A.length;i++){
       c.globalAlpha=.6*Math.abs(Math.sin(i/S.folds*9.2-t*S.flutter+metres));
       poly(wave(i/S.folds,.6)>0?S.dark:S.lit,...A[i-1],...B[i-1],...B[i],...A[i]);
     }
     c.globalAlpha=1;
     line('#ff9360',.032,...A.flat());
     const band=p=>p.slice(1,3);
     poly('#ffdeb0',...band(A).flat(),...band(B).reverse().flat());
   });
 }
 function landscape(f,reduce){
   const m=passFrame(w,h,f,reduce),{k,sky,floor,dx}=m;
   const depth=1-V.backRow,ground=sky+(floor-sky)*depth;
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
   rect(grad(0,sky,0,h,'#f1c099','#ffebce','#ffebc7','#f6cc9d'),0,sky-3,w,h-sky+4);
   function plate(img,x,width){
     const height=width*img.height/img.width;
     c.drawImage(img,x,sky-height,width,height);
   }
   plate(imgs.mesas,m.farLeft,m.farWidth);
   plate(imgs.flanke,m.slopeLeft,m.slopeWidth);
   c.globalAlpha=V.saltContrast;
   // Position des Korns im Gelände. In der Korbebene zieht es genau so schnell wie die Fahnen.
   for(const g of salt){
     const yy=sky+(h-sky)*g.z,depth=(yy-sky)/(floor-sky);
     const xx=((w+50)*g.x-dx*k*depth+2*(w+50))%(w+50)-25;
     rect(g.light?'#fffef1':'#98532d',xx,yy,.6+g.len*depth*k*.44,.2+g.z*k*.06);
   }
   c.globalAlpha=1;
   for(const d of flags){
     const x=w*V.seat+(-d-dx)*k*depth;
     if(x < -k||x>w+k*16)continue;
     const wind=field.wind(-d,K.limit,HB.abq.tune.wind.hour*3600+f.time).u;
     flag(x,ground,d,wind,reduce?0:f.time/K.rate,k*depth);
   }
   return m;
 }
 const exterior=launchView(c,imgs,landscape);
 function dial(f,reduce){
   const {k,floor,u}=passFrame(w,h,f,reduce);
   const x=u+Math.max(D.minGap,k*D.offset),top=floor-K.limit*k;
   const y=floor-f.h*k,lead=Math.max(top,Math.min(floor,floor-f.forecast*k));
   const size=Math.max(12,Math.min(18,w*.023,h*.021));
   const [ink,red]=D.inks;
   c.save();
   c.globalAlpha=.55;
   line(ink,.85,x,top,x,floor);
   for(let i=0;i<=K.limit;i++){
     const y=floor-i*k;
     line(ink,.9,x,y,x+(i===0||i===K.limit?8:3),y);
   }
   c.globalAlpha=1;
   // Fester Zeithorizont. Der dünne Strich zeigt den Weg bei geschlossenen Ventilen.
   const dir=Math.sign(lead-y);
   if(dir&&Math.abs(lead-y)>2){
     line(red,1.55,x-3,y,x-3,lead);
     line(red,1.35,x-6,lead-dir*3,x-3,lead,x,lead-dir*3);
   }
   line(ink,1.7,x-8,y,x+10,y);
   c.font='500 '+size+'px "Helvetica Neue",Arial,sans-serif';
   c.textBaseline='middle';c.fillStyle=ink;
   const label=f.h>0&&f.h<.05?'< 0,1 m':f.h.toFixed(1).replace('.',',')+' m';
   c.strokeStyle='#ffebcccd';c.lineWidth=2.6;c.lineJoin='round';
   c.strokeText(label,x+14,y);c.fillText(label,x+14,y);
   c.restore();
 }
 return function render(f,reduce=false,clean=false,cssWidth=canvas.width,cssHeight=canvas.height,wide=false){
   w=cssWidth;h=cssHeight;pixel=canvas.width/w;
   const t=f.time/K.rate;
   const cmd=f.commands.at(-1),elapsed=cmd?(f.time-cmd.tick*HB.abq.tune.clock.step)/K.rate:0;
   const glow=cmd&&cmd.action!=='vent'?L.heat*(1-Math.exp(-elapsed/L.attack))*
     Math.exp(-Math.max(0,elapsed-K[cmd.action]/K.rate)/L.release):0;
   c.save();
   if(!wide&&t<K.cut&&f.phase!=='landed'){
     const z=Math.max(w/R.width,h/R.height),a=reduce?0:Math.min(1,t/K.cut);
     c.setTransform(pixel*z,0,0,pixel*z,(w-R.width*z)*pixel/2,(h-R.height*z)*pixel/2);
     inside(a*a*(3-2*a),glow,w<h?K.portrait:undefined);grain();
   }else{
     c.setTransform(pixel,0,0,canvas.height/h,0,0);
     exterior(f,glow,reduce);grain(V.grain);
     if(!clean)dial(f,reduce);
   }
   c.restore();
 };
};
