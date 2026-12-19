// Papier und Werkstoffe. Die Körnung bleibt beim Abspielen stehen.
globalThis.openingTools=function(c){
 const K=TakeSettings;
 let seed=K.seed;
 function rand(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
 function rect(col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function round(col,x,y,w,h,r=0){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 function ellipse(col,x,y,rx,ry,r=0){c.beginPath();c.ellipse(x,y,rx,ry,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
 function paint(col,d){c.fillStyle=col;c.fill(new Path2D(d))}
 function poly(col,...p){c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fillStyle=col;c.fill()}
 function line(col,w,...p){c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
 function grad(x,y,u,v,...stops){
   const g=c.createLinearGradient(x,y,u,v);
   stops.forEach((s,i)=>g.addColorStop(Array.isArray(s)?s[0]:i/(stops.length-1),Array.isArray(s)?s[1]:s));
   return g;
 }
 function local(x,y,r,draw){c.save();c.translate(x,y);c.rotate(r);draw();c.restore()}
 function inside(d,draw){c.save();c.clip(new Path2D(d));draw();c.restore()}
 function dents(x,y,w,h,n,s){
   for(let i=0;i<n;i++){
     const a=x+w*rand(),b=y+h*rand(),l=rand()**5*s;
     rect(i%3?'#100c2280':'#ffb746a0',a,b,l+.4,(.5+rand())*1.1);
     if(l>s*.7)rect('#ffdda755',a-1,b-1,l,.65);
   }
 }
 function metal(x,y,w,h){return grad(x,y,x+w,y+h,'#262435','#9b7865','#ffe6ab','#6e6260','#2f2732','#f7a94b','#9c5031')}
 return {c,rand,rect,round,ellipse,paint,poly,line,grad,local,inside,dents,metal};
};
globalThis.openingPaper=function(c){
 const K=TakeSettings,texture=document.createElement('canvas'),s=347;
 texture.width=texture.height=s;
 const pen=texture.getContext('2d'),im=pen.createImageData(s,s),{rand}=openingTools(pen);
 for(let i=0;i<im.data.length;i+=4){
   const l=rand()*255;im.data[i]=im.data[i+1]=im.data[i+2]=l;im.data[i+3]=255;
 }
 pen.putImageData(im,0,0);
 const pattern=c.createPattern(texture,'repeat');
 return (factor=1)=>{
   c.save();c.setTransform(1,0,0,1,0,0);c.fillStyle=pattern;
   c.globalAlpha=K.grain*factor;c.fillRect(0,0,c.canvas.width,c.canvas.height);c.restore();
 };
};
