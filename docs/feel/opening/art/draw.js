'use strict';
// Die Formstudie zeichnet die Vorlagen, Figuren, Stoffbahnen und Schatten.
globalThis.openingArt = function({c,imgs,K,W,H,cl,pi,mix,ramp}){
 let seed=K.seed;
 function random(){return (seed=(1664525*seed+1013904223)>>>0)/4294967296}
 const grain=document.createElement('canvas');grain.width=grain.height=237;
 const pen=grain.getContext('2d'),dots=pen.createImageData(237,237);
 for(let i=0;i<dots.data.length;i+=4){dots.data[i]=dots.data[i+1]=dots.data[i+2]=random()*255;dots.data[i+3]=255}
 pen.putImageData(dots,0,0);
 const pattern=c.createPattern(grain,'repeat');
 function fade(x,y,u,v,...stops){
   let g=c.createLinearGradient(x,y,u,v);stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
 }
 function fill(col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function poly(col,...p){c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fillStyle=col;c.fill()}
 function stroke(col,w,...p){c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
 function oval(col,x,y,a,b,angle=0){c.beginPath();c.ellipse(x,y,a,b,angle,0,pi*2);c.fillStyle=col;c.fill()}
 const ink='#241e2a',shadow='#302332';
 function ground(t,variant,move,low=false){
   const y=K.horizon*H,wide=W*K.reserve,left=-W*.042+move*W;
   if(variant==='A'){
     const img=imgs.ridge,h=wide*700/img.width;
     c.drawImage(img,0,0,img.width,700,left,y-h,wide,h+.7);
   }else{
     fill(fade(0,0,0,y,'#0e327d','#2758ae','#8098cb','#fcdbb7'),0,0,W,y);
     const img=imgs.sandia,h=wide*237/img.width;
     c.drawImage(img,0,0,img.width,237,left,y-h,wide,h+.7);
   }
   fill(fade(0,y,0,H,'#f1cbad','#fff0d3','#ffe8c7','#f4c593'),0,y,W,H-y);
   fill('#ffffe680',0,y,W,1.3);
   seed=K.seed;
   for(let i=0;i<610;i++){
     let z=random()**1.65;
     let x=(random()*W+move*W*(2+10*z))%W;
     fill(i%3?'#ac64521a':'#fffce761',x,y+(H-y)*z,1+random()*z*17,.22+z*random()*.77);
   }
   // Steinsalzstreifen, nah an der Kamera.
   const land=H*(low?.943:.96);
   c.beginPath();c.moveTo(0,H);
   for(let x=0;x<=W+4;x+=4) {
     let p=x/W+move*5;
     c.lineTo(x,land+H*(.038*Math.sin(p*4.65)-.019*Math.cos(p*3.1)+.00085*random()));
   }
   c.lineTo(W,H);c.fillStyle=fade(0,land-35,0,H,'#943d2b','#431f2b');c.fill();
 }
 function ribbon(x,y,v,t,len){
   const end=Math.atan2(v*1.6,1),p=[x,y];let u=x,h=y;
   for(let i=0;i<16;i++){
     const a=end+Math.sin(i*.68-9*t)*.14*Math.abs(Math.sin(end))+.05*Math.sin(t*5+i*.3);
     u+=Math.sin(a)*len/16;h+=Math.cos(a)*len/16;p.push(u,h);
   }
   stroke('#762716',.16,...p);stroke('#fa5124',.105,...p);
 }
 function truck(x,y,k,t,car,loaded=true){
   const s=K.car/602;
   c.save();c.translate(x,y);c.scale(k,k);
   poly(shadow,-2.62,.02,2.52,0,-1.14,-.4,-5.7,-.4);
   oval('#271c24b3',0,0,2.48,.06);
   const wobble=Math.sin(t*17)*.017*cl(-car.speed/12);
   stroke(ink,.042,1.58,-1.05,1.58,-3.02+wobble);
   ribbon(1.58,-3.02+wobble,car.relative,t,K.ribbon);
   c.save();c.scale(-s,s);c.translate(-301,-270);
   if(loaded && t<7.3){
     c.save();c.translate(167,162);c.scale(1,1-ramp(6.1,7.3,t));
     oval('#42232a',0,-2,111,58);oval('#b54a23',5,-20,98,33);
     for(const a of [-64,54])fill('#2e2228',a,-46,8,66);
     c.restore();
   }
   c.drawImage(imgs.truck,0,wobble/s,602,280);
   for(const [id,cx,cy,r] of HB.abq.tune.car.wheels){
     c.save();c.translate(cx,cy);c.rotate(-car.x/(s*r));c.drawImage(imgs[id],-r,-r,r*2,r*2);c.restore();
   }
   c.restore();c.restore();
 }
 function person(x,y,s,phase,reach,coat){
   c.save();c.translate(x,y);c.scale(s,s);
   poly(shadow,-.2,0,.2,0,-3.4,-.23,-4,-.22);
   const step=.24*Math.sin(phase);
   stroke(ink,.135,-step,0,.02,-.87,step,0);
   poly(coat,-.21,-.74,-.155,-1.36,.13,-1.41,.2,-.77);
   stroke('#d17636',.043,.125,-1.36,.17,-.87);
   oval(ink,-.02,-1.55,.14,.19);stroke(ink,.067,-.26,-1.65,.18,-1.65);
   stroke(coat,.105,-.05,-1.29,-.23,-1.03,-.27-.37*reach,-.79-.38*reach);
   c.restore();
 }
 function rig(x,y,k,angle,f,unroll,fire,t,passengers){
   // Waagerechte Hülle streift das Salz. Kronenhöhe und Bauch wachsen mit der Füllung.
   const turn=angle*pi/2,h=mix(3,20,unroll),r=mix(.16,8.48,f);
   c.save();c.translate(x,y);c.scale(k,k);
   const neckX=-Math.cos(turn)*3.65, neckY=-mix(.23+.56*f,3.8,Math.sin(turn));
   const u=Math.cos(turn),v=Math.sin(turn);
   function mid(a){
     const dist=a*h;
     // Im Liegen hängt das Maul tiefer als der Bauch.
     return [neckX-u*dist,neckY-v*dist-u*(r-.22)*Math.sin(Math.min(1,a*1.68)*pi/2)+u*(1-f)*.06*Math.sin(19*a+t*3)];
   }
   const bands=[.117,.167,.246,.348,.47,.588,.705,.806,.891,.955,.991,1,.988,.947,.88,.79,.66,.48,.295,.12,.02];
   const edge=(row,b)=>{
     const a=row<=16?row/18:([.95,.983,.998,1])[row-17],[cx,cy]=mid(a),q=bands[row]*r*b;
     return [cx+q*v,cy-q*u];
   };
   const tip=mid(0);
   if(fire>.01){
     const glow=c.createRadialGradient(tip[0],tip[1],0,tip[0],tip[1],10);
     glow.addColorStop(0,'#ffb5009c');glow.addColorStop(1,'#ff730000');
     c.save();c.globalAlpha=fire;fill(glow,tip[0]-10,tip[1]-10,20,20);c.restore();
   }
   const shades=['#391e30','#512133','#63202e','#8d2023','#aa2b20','#d34619','#d85620','#ec7622','#ffac38','#ffd06a','#ffdc7f','#ffec99'];
   for(let j=0;j<12;j++){
     let path=[],a=-Math.cos(j*pi/12),b=-Math.cos((j+1)*pi/12);
     for(let i=0;i<bands.length;i++)path.push(...edge(i,a));
     for(let i=bands.length-1;i>=0;i--)path.push(...edge(i,b));
     const [sx,sy]=mid(1),paint=fade(...tip,sx,sy,fire>.1?'#e85012':'#411f2d',shades[j],shades[j],shades[j],j<5?'#b14322':'#ffb43c');
     poly(paint,...path);c.strokeStyle=paint;c.lineWidth=.043;c.stroke();
     if(j>0)stroke('#321d3547',.027,...path.slice(0,2*bands.length));
   }
   if(fire>0){
     const g=c.createRadialGradient(...tip,0,...tip,9);
     g.addColorStop(0,'#fff2a1');g.addColorStop(.4,'#ffab31cc');g.addColorStop(1,'#ff7b1300');
     c.save();c.beginPath();for(let j of [-1,1])for(let i=0;i<bands.length;i++)c.lineTo(...edge(j<0?i:bands.length-1-i,j));
     c.closePath();c.clip();c.globalAlpha=fire;fill(g,tip[0]-10,tip[1]-10,20,20);c.restore();
   }
   // Korb und Brennerrahmen.
   for(const side of [-.69,.69]){
     stroke(ink,.037,side,-.92,...edge(0,side));
     stroke(ink,.057,side,-.97,side*.73-u*1.2,-1.55-v*.98);
   }
   const bx=-1.24*u,by=-1.55-v*.98;
   stroke(ink,.14,bx-.55,by,bx+.55,by);
   if(fire>.01){
     const len=2.06+Math.sin(t*31)*.27;
     c.save();c.globalAlpha=fire;
     poly('#fff7ab',bx-.22,by,bx+.22,by,bx-u*len,by-v*len);c.restore()
   }
   if(passengers>0)for(let i of [-1,1]){
     const z=-.87-passengers*(.66+i*.06);oval(ink,i*.34,z,.132,.163);fill(ink,i*.34-.17,z+.13,.34,.51);
   }
   poly('#4f2621',-.89,-1.08,-.78,0,.78,0,.89,-1.08);
   poly('#af672b',.26,-1.08,.89,-1.08,.78,0,.26,0);
   for(let j=1;j<5;j++)stroke('#2f1e2c70',.034,-.78,-j*.21,.78,-j*.21);
   stroke(ink,.12,-.91,-1.09,.91,-1.09);c.restore()
 }

 function shade(h,roll,fan,rot){
   // Schrägprojektion des Stoffbauchs auf den Boden.
   const dx=h*K.light,dy=h*.15;
   const neck=3.1+rot*4,reach=mix(5+roll*18+fan*12,43,rot);
   const length=reach-neck,tall=.12+fan*1.34;
   const color='#241d31';
   c.save();c.translate(-dx,-dy);c.transform(-1,-.078,0,1.1,0,0);
   c.beginPath();c.moveTo(neck,0);
   c.bezierCurveTo(neck+length*.18,-tall*.25,neck+length*.38,-tall*1.2,neck+length*.7,-tall);
   c.bezierCurveTo(reach+length*.10,-tall*.7,reach+length*.08,tall*.6,neck+length*.74,tall*.94);
   c.bezierCurveTo(neck+length*.44,tall*1.3,neck+length*.14,tall*.15,neck,0);
   c.fillStyle=color;c.fill();stroke(color,.045,2,-.08,neck,-.11,neck,.09,2,.07);
   c.restore();
 }

 function finish(){c.globalAlpha=K.grain;fill(pattern,0,0,W,H)}
 return {ground,truck,shade,person,rig,fill,stroke,oval,poly,ink,shadow,ribbon,finish};
};
