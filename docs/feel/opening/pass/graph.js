// Der einzige veränderliche Parameter ist der Zeitpunkt eines zweiten Heizstoßes.
// Höhen, auch die des Griffs, kommen ausschließlich aus der Flugrechnung.
globalThis.passPlot=function(canvas){
 const G=PassSettings.graph,c=canvas.getContext('2d');
 let w,h,left,span,top,floor,ratio,font,axis=G.future;
 function fit(){
   const box=canvas.getBoundingClientRect();
   w=box.width;h=box.height;
   if(!w||!h)return false;
   ratio=Math.min(globalThis.devicePixelRatio||1,PassSettings.maxPixels/Math.max(w,h));
   const width=Math.round(w*ratio),height=Math.round(h*ratio);
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
   font=Math.min(16,Math.max(11,Math.floor(w/36)),Math.max(11,Math.floor(h/7)));
   left=font*3.65;span=w-left-font*1.65;
   top=font*.74;floor=h-font*1.8;
   return true;
 }
 function position(clientX,history){
   const t=(clientX-canvas.getBoundingClientRect().left-left)*axis/span;
   if(history)return Math.max(0,Math.min(history.duration,t));
   return Math.min(G.future-G.step,Math.max(0,Math.round(t/G.step)*G.step));
 }
 function peak(trace){return trace?trace.points.reduce((a,p)=>Math.max(a,p.h),0):0}
 function paint(base,other,delay,range,sample=null){
   if(!fit())return;
   const review=!!base.duration,valid=other?.fired,comparing=delay!==null;
   const divisions=G.future/G.grid;
   const grid=review?Math.max(1,Math.ceil(base.duration/G.future)*G.grid):G.grid;
   axis=divisions*grid;
   const max=Math.max(G.minHeight,G.margin*Math.max(peak(base),peak(other),range));
   const unit=10**Math.max(0,Math.floor(Math.log10(max))-1);
   const upper=Math.ceil(max/unit)*unit;
   const x=t=>left+span*t/axis,y=z=>floor-(floor-top)*z/upper;
   c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
   c.font='400 '+font+'px "Helvetica Neue",Arial,sans-serif';
   c.lineJoin='round';c.lineCap='round';c.textBaseline='middle';
   function path(points,color,width=1,opacity=1,dash=[]){
     c.globalAlpha=opacity;c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.beginPath();
     for(const [a,b] of points)c.lineTo(a,b);
     c.stroke();c.globalAlpha=1;
   }
   function point(px,py,color,r=G.point){
     c.fillStyle=color;c.beginPath();c.arc(px,py,r,0,2*Math.PI);c.fill();
   }
   function label(text,a,b,align='center'){
     c.fillStyle=G.ink;c.textAlign=align;c.fillText(text,a,b);
   }
   label(upper+' m',left-9,top,'right');label('0',left-9,floor,'right');
   path([[left,top],[left,floor],[x(axis),floor]],G.ink,1,.48);
   path([[left,top],[x(axis),top]],G.ink,.75,.22);
   for(let t=0;t<=axis;t+=grid){
     const u=x(t);
     path([[u,floor],[u,floor+3]],G.ink,1,.55);
     const word=t===0?(review?'Start':'jetzt'):(review?'':'+')+t+(t===axis?' s':'');
     label(word,u,floor+font*1.14);
   }
   const curve=tr=>tr.points.map(p=>[x(p.t),y(p.h)]);
   const original=curve(base);
   path(original,G.ink,G.stroke,valid?.70:1,valid?[4,4]:[]);
   point(...original.at(-1),G.ink,G.point*.65);
   if(comparing){
     const u=x(delay);
     if(valid){
       // Bis zum Eingriff sind beide Bahnen deckungsgleich.
       const pts=other.points;
       let i=pts.findIndex(p=>p.t>=delay);
       if(i<0)i=pts.length-1;
       const a=pts[Math.max(0,i-1)],b=pts[i];
       const v=y(a.h+(b.h-a.h)*(delay-a.t)/(b.t-a.t||1));
       path([[u,top],[u,floor]],G.heat,1,.53);
       path(original.slice(0,i).concat([[u,v]]),G.ink,G.stroke);
       const change=[[u,v],...curve(other).slice(i)];
       path(change,G.heat,G.stroke*1.3);
       point(u,v,G.heat);point(...change.at(-1),G.heat,G.point*.65);
     }else path([[u,top],[u,floor]],G.heat,1,.65,[2,3]);
   }
   point(...original[0],G.ink);
   if(review){
     for(const p of base.points){
       if(p.burning)path([[x(p.t),floor-1],[x(p.t),floor+1]],G.heat,G.stroke*1.5);
     }
     if(sample){
       path([[x(sample.t),top],[x(sample.t),floor]],G.heat,1,.68);
       point(x(sample.t),y(sample.h),G.heat);
     }
   }
 }
 return {paint,position,peak};
};
