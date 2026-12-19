// Gemeinsame Projektion des fernen Tafelbergs, der ganzen Flanke und der horizontalen Salzfläche.
// Eingang in Metern. Die Bildränder der fotografierten Flanke sind endlich.
globalThis.ridgeView=function(c,imgs){
 const R=RidgeSettings,{width:W,height:H}=R;
 const {rect,grad,rand}=openingTools(c),k=W/R.span,w=R.overscan*W,s=w/imgs.mesas.width;
 const grains=Array.from({length:R.salt.count},(_,i)=>({
   u:rand(),v:.01+.99*rand()**1.4,length:.4+rand()**3*R.salt.marks,bright:i%3===0,
 }));
 const plane=grad(0,H*R.horizon,0,H,'#f3c7a8','#ffeaca','#ffe7c0','#f4c38f');
 function at(x=0,h=0,flat=false){
   const pos=Math.max(-R.travel,Math.min(R.travel,x));
   const sky=H*R.horizon+k*h*R.tilt;
   const layers=R.sources.map(([id,depth])=>{
     const image=imgs[id],z=flat?R.sources[1][1]:depth;
     const left=(W-w)*.5-pos*k/z;
     // Die gemeinsame Unterkante aller Rücken verhindert Lücken am Horizont.
     return {id,left,top:sky-image.height*s,width:image.width*s,height:image.height*s};
   });
   const floor=H*R.ground+k*h*(1+R.tilt);
   return {k,sky,floor,layers,offset:pos*k};
 }
 function draw(x,h=0,flat=false,upper=0){
   const shot=at(x,h,flat),{sky,floor,layers,offset}=shot;
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
   c.save();c.beginPath();c.rect(0,upper,W,H-upper);c.clip();
   // Kleine Überlappung unter den Felskanten für Bruchteile eines Pixels.
   rect(plane,0,sky-3,W,H-sky+3);
   const far=layers[0];
   if(far.top>upper)c.drawImage(imgs.mesas,0,0,imgs.mesas.width,1,far.left,upper,far.width,far.top-upper+1);
   for(const p of layers)c.drawImage(imgs[p.id],p.left,p.top,p.width,p.height);
   // Perspektivische Körnung. Jedes Korn hat seine eigene Tiefe und liegt fest im Gelände.
   c.globalAlpha=R.salt.contrast;
   for(const g of grains){
     const y=sky+(H-H*R.horizon)*g.v*(floor-sky)/(H*(R.ground-R.horizon));
     const z=(y-sky)/(floor-sky);
     const xx=((W+100)*g.u+2*(W+100)-offset*z)%(W+100)-50;
     rect(g.bright?'#fffcee':'#aa6641',xx,y,.75+g.length*g.v,.25+.85*g.v);
   }
   c.restore();return shot;
 }
 return {at,draw};
};
