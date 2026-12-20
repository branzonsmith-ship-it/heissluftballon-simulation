// Die Kulissen bestehen aus ungeteilten Midjourney-Panoramen.
// Die Vorderkanten der Ebenen beziehen sich jeweils auf ein 650 × 218 großes Vorschaubild.
(function(HB){
  'use strict';
  const {tune:T,sim:S,images:I,paper:P}=HB.abq;
  const smooth=HB.abq.dusk.smooth,clamp=x=>Math.min(1,Math.max(0,x));
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const edges={
    pass:[[0,72],[23,62],[43,47],[66,40],[100,24],[147,55],[188,72],[212,76],[235,61],[270,84],[289,77],[314,64],[341,40],[363,53],[385,71],[409,94],[445,109],[483,107],[505,95],[533,81],[559,98],[590,115],[623,117],[650,122]],
    ice:[[0,97],[36,109],[95,135],[124,130],[170,128],[216,136],[270,149],[307,159],[366,166],[418,170],[490,170],[557,174],[615,151],[650,135]],
    ridge:[[0,127],[51,158],[100,185],[142,181],[189,190],[225,195],[300,181],[344,184],[378,194],[442,214],[650,218]],
    bhutan:[[0,32],[44,56],[88,73],[137,100],[179,123],[223,147],[267,161],[335,177],[420,209],[490,217],[650,218]],
    neckar:[[0,85],[53,82],[104,77],[152,71],[203,65],[239,63],[273,63],[317,70],[351,75],[403,70],[442,69],[497,80],[549,64],[587,55],[623,57],[650,62]],
    tuebingen:[[0,159],[61,147],[95,140],[133,144],[184,150],[243,160],[314,170],[371,178],[468,199],[562,206],[650,215]],
    cloud1:[[0,53],[140,54],[295,52],[428,52],[574,50],[650,49]],
    cloud2:[[0,72],[67,74],[115,80],[154,73],[209,82],[291,74],[328,87],[415,100],[483,92],[520,100],[589,130],[650,150]],
    cloud3:[[0,65],[45,60],[84,52],[115,61],[196,86],[275,75],[368,86],[442,83],[513,95],[591,80],[650,78]]
  };
  const strips=new Map();
  function strip(id){
    if(strips.has(id))return strips.get(id);
    const img=I[id];if(!img?.ready)return null;
    const plate=document.createElement('canvas'),p=plate.getContext('2d');
    const w=plate.width=img.width,h=plate.height=img.height;
    const cloud=id.startsWith('cloud'),f=cloud?11:3;
    p.drawImage(img,0,0);
    p.globalCompositeOperation='destination-in';
    p.scale(w/650,h/218);p.beginPath();p.moveTo(-50,300);
    p.lineTo(-50,edges[id][0][1]+f);
    for(const [x,y] of edges[id])p.lineTo(x,y+f);
    p.lineTo(710,edges[id].at(-1)[1]+f);p.lineTo(710,300);p.closePath();
    p.filter='blur('+Math.round((cloud?7:.57)*w/650)+'px)';p.fill();
    strips.set(id,plate);return plate;
  }
  // Der erste schmale Himmelsstreifen bestimmt den Farbverlauf nach oben.
  // Nur die ferne Platte hat einen Himmel. Die anderen Ebenen sind maskiert.
  function skyBand(img){
    const band=document.createElement('canvas');band.width=54;band.height=1;
    const c=band.getContext('2d');
    c.imageSmoothingQuality='high';
    c.drawImage(img,0,0,img.width,Math.max(3,Math.floor(img.height*.017)),0,0,54,1);
    return band;
  }
  function createScene(canvas,def){
    const c=canvas.getContext('2d'),L=def.area,id=def.id;
    const snow=L.pass==='summit',town=L.pass==='grove';
    let band;
    const light=HB.abq.daylight.at(def,0,{...T.light,run:2.9,warmth:1.04});
    let X=0,A=0,k=1,W=1,H=1,ground=0,t=0,horizon=0,wide=0,mist=0,age=-1,alt=0;
    const x=(u,d=1)=>W*.5+(u-X)*k*d,y=h=>ground-h*k;
    function gradient(y0,y1,...stops){
      const gr=c.createLinearGradient(0,y0,0,y1);
      stops.forEach((v,i)=>gr.addColorStop(i/(stops.length-1),v));return gr;
    }
    function wash(a,b,...stops){c.fillStyle=gradient(a,b,...stops);c.fillRect(0,a,W,H-a+1);}
    function plate(name,scale,base,drift,alpha=1,cut=true,shift=0){
      const img=cut?strip(name):I[name];if(!img?.width||alpha<.003)return;
      const w=Math.max(W*scale,H*(scale+1.04)),h=w*img.height/img.width;
      const edge=H*base-h,space=(w-W)*.5;
      const left=-space-space*.978*Math.tanh(((X-(snow?1350:250))*drift+W*shift)/space);
      c.save();c.globalAlpha=clamp(alpha);
      if(!cut && edge>0){band??=skyBand(img);c.drawImage(band,left,0,w,edge+1);}
      c.drawImage(img,left,edge,w,h);
      if(base<1)c.drawImage(img,0,img.height-3,img.width,3,left,H*base-.5,w,H*(1-base)+1);
      c.restore();
    }
    function ranges(){
      // Die fernen Gipfel wandern nur wenige Pixel. Die näheren Grate
      // geben beim Aufstieg nacheinander den Blick auf den Gletscher frei.
      const rise=clamp(alt/(snow?540:180));
      horizon=H*(.572+rise*.145+.068*wide);
      const base=horizon/H;
      const w=Math.max(W*1.12,H*2.16),h=w/3;
      const top=H*(snow?.23:town?.25:.17)+H*(rise*.048+wide*.098);
      plate(id,1.12,(top+h)/H,.042,1,false,snow?.02:0);
      const sky=snow?'#10265b':town?'#193973':'#152957';
      c.fillStyle=gradient(0,top+h*.108,sky,sky+'ca',sky+'57',sky+'00');
      c.fillRect(0,0,W,top+h*.108);
      if(snow){
        plate('pass',1.25,base+.31+rise*.12,.098,1-smooth(wide*1.35),true,.05);
        plate('ice',1.52,base+.215+rise*.33,.258,1-wide,true,-.065);
      }else if(town){
        plate('neckar',1.36,base+.355+rise*.132,.62,1);
        plate('tuebingen',1.57,base+.195+rise*.27,1.26);
      }else{
        plate('ridge',1.36,base+.148+rise*.078,.42,.99);
        plate('bhutan',1.47,base+.322+rise*.22,.92,1);
      }
    }
    const marks=Array.from({length:1100},(_,i)=>{
      const r=P.rng(1379+i*731);
      return [r(),r(),r()**3,r()];
    });
    function field(){
      const start=horizon+H*(snow?.033:.024);
      if(start>H)return;
      const depth=Math.max(2,ground-start);
      c.save();c.globalAlpha=1-wide;
      wash(start-2,start+depth,snow?'#667697':town?'#584433':'#4e4b54',snow?'#d8c6b6':town?'#ce9e59':'#c49258',snow?'#fff0d6':town?'#f7d197':'#ecc592');
      for(const [u,z,v,f] of marks){
        const py=start+z*z*depth*1.65;
        if(py>H)continue;
        const period=W+40,d=u*period-X*k*z*z*1.41;
        c.fillStyle=f<.38?'#fff4c93d':'#603e2a2a';
        c.fillRect(d-period*Math.floor(d/period)-15,py,.6+v*9*z,.42+.45*z);
      }
      c.restore();
    }
    function obstacle(q,j){
      const a=x(q.x-q.r),w=q.r*2*k,h=k*q.h;
      if(a>W||a+w<0||y(q.h)>H+6)return;
      const img=town?I.tuebingen:snow?(j?I.pass:I.ice):I.bhutan;
      c.save();
      const tail=Math.min(w*.38,h*light.run);
      const shade=c.createLinearGradient(a-tail,ground,a+w,ground);
      shade.addColorStop(0,'#26203800');shade.addColorStop(.38,'#26203898');shade.addColorStop(1,'#291c3233');
      c.fillStyle=shade;c.beginPath();c.moveTo(a-tail,ground-h*.04);
      c.lineTo(a+w,ground);c.quadraticCurveTo(a+w*.17,ground+h*.13,a-tail,ground-h*.04);c.fill();
      c.beginPath();c.moveTo(a,ground);
      for(let i=0;i<=320;i++){
        const wx=q.x+q.r*(i/160-1);
        c.lineTo(x(wx),y(S.terrain(L,wx)));
      }
      c.lineTo(a+w,ground+.6);c.closePath();c.clip();
      const cut=town?.64:snow?.38:.692;
      if(img.ready)c.drawImage(img,0,img.height*cut,img.width,img.height*(1-cut),a-w*.19,ground-h*1.18,w*1.33,h*1.2);
      c.fillStyle=gradient(ground-h,ground,'#00132600','#0a152574');c.fillRect(a,ground-h,w,h+.7);
      c.restore();
    }
    function clouds(front){
      if(!snow||mist<.001)return;
      // Eine Wolkendecke mit Horizont und zwei schneller vorbeiziehenden
      // Rändern. Keine einzelnen, sich wiederholenden Wolkenstempel.
      const lift=(alt-555)/1650;
      const sheet=.996+wide*.114+lift*.31;
      const push=Math.sin((X-2060)/2600+t*.003);
      if(!front){
        plate('cloud1',1.19,sheet+.02,.032,mist,true,push*.064);
        plate('cloud3',1.48,sheet+.118,.051,mist*.82,true,push*.164);
      }else{
        plate('cloud2',1.77,sheet+.208,.094,mist,true,push*.303);
        c.save();c.globalAlpha=mist*(1-wide)*.76;
        wash(0,H,'#bed2ef00','#fbe3d3cc','#a7bddaac','#19264544');c.restore();
      }
    }
    function draw(w,h,g){
      W=w;H=h;ground=H*.5+A*k;alt=g?.st.balloon.altitude??0;
      age=g?.summitAt==null?-1:(g.simT-g.summitAt)/L.timeScale;
      wide=age<0?0:smooth(age/(reduced?1:13.6))*smooth((alt-180)/295);
      mist=smooth((alt-363)/152)*(age>=0?1:smooth((X-1555)/543));
      light.day=1-smooth((age-9)/52)*.84;light.warmth=1.05-.64*(1-light.day);
      c.save();ranges();field();
      if(snow)HB.abq.dusk.sky(c,W,H,age,mist);
      for(const [i,q] of L.hills.entries())obstacle(q,i);
      clouds(false);c.restore();
    }
    function drawFront(){
      c.save();clouds(true);
      const edge=ground+Math.max(.09*H,Math.min(.129*H,26*k));
      if(edge<H && wide<.001){
        const rand=P.rng(4501);
        c.fillStyle=gradient(edge,H,'#222032','#0c1323');c.beginPath();c.moveTo(0,H);
        for(let i=0;i<W+6;i+=3)c.lineTo(i,edge+H*.009*Math.sin((i+X*k*1.3)*.008)+rand()*1.8);
        c.lineTo(W,H);c.fill();
      }
      c.restore();
      if(snow)HB.abq.dusk.tint(c,W,H,age);
    }
    return {light,get horizon(){return horizon;},setTime(s){t=reduced?0:s;light.t=t;},setCamera(u,a,z){X=u;A=a;k=z;},setRiver(){},update(){},draw,drawFront};
  }
  HB.abq.mountains={createScene};
})(globalThis.HB);
