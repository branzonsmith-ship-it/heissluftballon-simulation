// Konstante Brennweite. Der gezeichnete Durchmesser folgt dem Volumen.
globalThis.probeView=function(canvas,imgs){
 const c=canvas.getContext('2d',{alpha:false}),K=SoundingSettings;
 const {grad,poly,rect,line,ellipse,local,rand}=openingTools(c),paper=openingPaper(c),land=ridgeView(c,imgs);
 const clamp=t=>Math.max(0,Math.min(1,t));
 const blend=(a,b,t)=>'rgb('+a.map((x,i)=>Math.round(x+(b[i]-x)*t)).join(',')+')';
 const strips=Array.from({length:850},()=>[rand(),rand()**1.4,rand()**3,rand()]);
 function terrain(W,H,s){
   const z=s.z-K.site,y=H*(.65+.062*Math.log1p(z/310));
   const u=clamp(z/25200),f=H*1.17;
   if(z<3400){

     c.save();
     c.translate(W/2-800,y-H*.65);
     land.draw(0,0,false,H*.65-y);
     c.restore();
   }
   if(z<=0)return;
   const shade=grad(0,0,0,y,
     [0,blend([8,37,106],[2,4,12],u)],
     [.51,blend([83,118,193],[4,21,64],u)],
     [.85,blend([179,170,181],[15,75,160],u)],
     [.957,blend([243,191,154],[84,164,215],u)],
     [1,blend([244,200,163],[254,226,176],u)]);
   // Gerade Sichtstrahlen zur Kugel. Die Kameraneigung wird im Bild mitgeführt.
   const dip=Math.sqrt((1+z/6356766)**2-1);
   const horizon=x=>y+dip*(Math.hypot(f,x-W/2)-f);
   const row=[];
   for(let j=0;j<=96;j++)row.push(W*j/96,horizon(W*j/96));
   c.save();c.globalAlpha=clamp(z/3400);
   rect(shade,0,0,W,H);
   const air=grad(0,y-18,0,H,'#fce5c7','#c49783','#643943','#342238');
   poly(air,...row,W,H,0,H);
   line('#fff0ce',1.3,...row);
   for(const [a,b,l,h] of strips){
     const x=a*W,top=horizon(x),v=top+b*(H-top);
     rect(h<.7?'#200f3829':'#ffdeb738',x,v,1+l*92*b,.35+1.6*b);
   }
   c.restore();
 }
 function instrument(r,burst){
   const tie=r+89;
   if(!burst){
     const material=c.createRadialGradient(r*.56,-r*.45,r*.07,r*.06,0,r*1.05);
     for(const [t,col] of [[0,'#fffedf'],[.47,'#fdf4cb'],[.65,'#efc18f'],[.78,'#b57663'],[.89,'#723d47'],[1,'#45283c']])material.addColorStop(t,col);
     poly('#75403f',-r*.106,r*.93,-3,r+7,3,r+7,r*.106,r*.93);
     ellipse(material,0,0,r,r);
     c.beginPath();c.arc(0,0,r-.6,-Math.PI*.67,Math.PI*.36);
     c.strokeStyle='#fffcecdd';c.lineWidth=1.6;c.stroke();
     line('#36202e',1.7,-3,r+4,3,r+4);
     line('#291b31',1.15,0,r+4,0,tie);line('#ffe4a3',.52,1,r+4,1,tie);
     poly('#c43621',-4,r+12,0,r+8,4,r+12,0,r+35);
   }else{
     // Die Messung endet beim Riss. Die letzten Stoffstücke sind eine kurze Blende.
     c.save();c.globalAlpha=1-burst;
     for(let j=0;j<20;j++){
       const a=j*2.4,x=r*Math.sin(a),y=r*Math.cos(a);
       local(x*(1+burst*.42),y*(1+burst*.42)+burst*32,a+burst*j,()=>{
         poly(j%3?'#ffc478':'#fffad9',0,0,6,-13,4,15,-5,9);
       });
     }
     c.restore();
     line('#ccb798',1,0,tie,-3,tie-37,6,tie-59);
   }
   rect('#2b1d32',-7,tie,14,20);rect('#ff8c43',1,tie,6,20);
   rect('#fff4d1',1,tie+1,6,3);line('#241931',1.2,-4,tie+19,-4,tie+37);
 }
 function draw(s,burst=0,previous=null,clean=false){
   const H=800,W=H*canvas.width/canvas.height,small=W<850;
   c.save();c.setTransform(canvas.height/H,0,0,canvas.height/H,0,0);
   terrain(W,H,s);
   const r=s.d*K.projection/2,ratio=clamp((s.z-K.site)/(K.goal-K.site));
   const x=W*(small?.48:.565),y=H*((small?.53:.46)-ratio*(small?.048:.09));
   local(x,y,0,()=>instrument(r,burst));
   if(!clean){
     const sx=W-(small?34:66),h=z=>H*(.84-.735*(z-K.site)/(K.tapeHeight-K.site));
     const text=(caption,z,color,off=0)=>{
       c.font=(small?'19':'16')+'px Helvetica Neue, Arial, sans-serif';c.textAlign='right';
       c.fillStyle=color;c.fillText(caption,sx-17,h(z)+5+off);
     };
     c.lineCap='butt';
     line('#22213966',2,sx,h(K.site),sx,h(K.tapeHeight));
     line('#fff7e99e',1,sx,h(K.site),sx,h(K.tapeHeight));
     for(let i=2000;i<=K.tapeHeight;i+=1000){
       const w=i%5000===0?10:4;
       line('#fffee0b0',1,sx-w,h(i),sx,h(i));
     }
     const trop=Column.Z(11000);
     line('#36213dbb',1,sx-11,h(trop),sx+7,h(trop));
     text('Tropopause',trop,s.z<7200?'#372342':'#fff6de');
     line('#ffe88c',2,sx-13,h(K.goal),sx+10,h(K.goal));
     text('33 km',K.goal,'#fff2ad');
     if(previous!==null)line('#fffdf1',2.2,sx-10,h(previous),sx+10,h(previous));
     const sy=h(Math.min(K.tapeHeight,s.z));
     poly('#fb5b22',sx,sy,sx+15,sy-7,sx+15,sy+7);
   }
   paper(K.grain/TakeSettings.grain);
   c.restore();
 }
 return draw;
};
