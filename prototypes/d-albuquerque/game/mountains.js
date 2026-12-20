// Tibet. Drei Gebirgsketten, die zwei befahrbaren Pässe und ein
// zusammenhängendes Wolkenmeer. Das Objektiv folgt der Gondel.
(function(HB){
  'use strict';
  const {tune:T,sim:S,images:I,paper:P,dusk}=HB.abq;
  const smooth=dusk.smooth,clamp=x=>Math.min(1,Math.max(0,x));
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const edges={
    // Linien innerhalb der ursprünglichen, bereits beschatteten Felspartien.
    pass:[[0,72],[23,62],[43,47],[66,40],[100,24],[147,55],[188,72],[212,76],[235,61],[270,84],[289,77],[314,64],[341,40],[363,53],[385,71],[409,94],[445,109],[483,107],[505,95],[533,81],[559,98],[590,115],[623,117],[650,122]],
    ice:[[0,97],[36,109],[95,135],[124,130],[170,128],[216,136],[270,149],[307,159],[366,166],[418,170],[490,170],[557,174],[615,151],[650,135]],
    cloud1:[[0,52],[140,54],[295,52],[428,52],[574,50],[650,49]],
    cloud2:[[0,72],[67,74],[115,80],[154,73],[209,82],[291,74],[328,87],[415,100],[483,92],[520,100],[589,130],[650,150]],
    cloud3:[[0,65],[45,60],[84,52],[115,61],[196,86],[275,75],[368,86],[442,83],[513,95],[591,80],[650,78]]
  };
  function raster(w,h){
    const p=document.createElement('canvas');p.width=w;p.height=h;return p;
  }
  function createScene(canvas,def){
    const c=canvas.getContext('2d'),L=def.area,cache=new Map();
    const light=HB.abq.daylight.at(def,0,{...T.light,run:2.9,warmth:1.04});
    let X=0,A=0,k=1,W=1,H=1,ground=0,t=0,horizon=0,wide=0,age=-1,alt=0,rise=0,bank=0,lens=0,expression=.5;
    const x=(u,d=1)=>W*.5+(u-X)*k*d,y=h=>ground-h*k;
    const noise=P.rng(19571),paper=raster(277,277),g=paper.getContext('2d');
    const grain=g.createImageData(277,277);
    for(let i=0;i<grain.data.length;i+=4){
      grain.data[i]=grain.data[i+1]=grain.data[i+2]=Math.floor(noise()*255);
      grain.data[i+3]=255;
    }
    g.putImageData(grain,0,0);
    const stock=c.createPattern(paper,'repeat');
    function gradient(y0,y1,...stops){
      const gr=c.createLinearGradient(0,y0,0,y1);
      stops.forEach((v,i)=>gr.addColorStop(i/(stops.length-1),v));return gr;
    }
    // Nur der Wolkenrand ist weich. Darunter sind sämtliche Ebenen
    // undurchsichtig, auch in der Mitte des Kamerarückzugs.
    function ridge(id){
      if(cache.has(id))return cache.get(id);
      const img=I[id];if(!img?.ready)return null;
      const w=Math.min(img.width,Math.floor(Math.sqrt(16000000*img.width/img.height)));
      const h=Math.round(w*img.height/img.width);
      const strip=raster(w,h),p=strip.getContext('2d');
      const cloud=id.startsWith('cloud'),f=cloud?7:2.1;
      p.imageSmoothingQuality='high';p.drawImage(img,0,0,w,h);
      // Das diffuse Licht im Schnee bleibt kühl. Im Alpenglühen
      // behalten nur die Grate und die hellen Wolken ihr warmes Licht.
      const photo=p.getImageData(0,0,w,h),d=photo.data;
      const strength=cloud?.37:id==='tibet'?.79:id==='ice'?.77:.69;
      for(let j=0;j<d.length;j+=4){
        const R=d[j],G=d[j+1],B=d[j+2],Y=(R*5+G*9+B*2)*.0625;
        if(id==='ochre'){
          const a=smooth((R*.73+G*.27-14)/217);
          d[j]=17+230*a;d[j+1]=44+198*a;d[j+2]=92+143*a;
          d[j+3]=255*smooth((j/(w*h*4)-.344)/.088);
        }else{
          const hot=smooth((R-B-5)/84)*smooth((Y-(cloud?41:85))/99)*strength;
          d[j]=R+(255-R)*hot;
          d[j+1]=G+(249-G)*hot;
          d[j+2]=B+(246-B)*hot;
        }
      }
      p.putImageData(photo,0,0);
      if(!edges[id]){cache.set(id,strip);return strip;}
      p.globalCompositeOperation='destination-in';
      p.scale(w/650,h/218);p.beginPath();p.moveTo(-50,300);
      p.lineTo(-50,edges[id][0][1]+f);
      for(const [u,v] of edges[id])p.lineTo(u,v+f);
      p.lineTo(710,edges[id].at(-1)[1]+f);p.lineTo(710,300);p.closePath();
      p.filter='blur('+Math.round((cloud?4.6:.53)*w/650)+'px)';p.fill();
      cache.set(id,strip);return strip;
    }
    function chain(id,width,center,distance,focus,pan=0){
      const img=ridge(id);
      if(!img?.width)return;
      const w=Math.max(W*width,H*width*1.69),h=w*img.height/img.width;
      const free=(w-W)*.5;
      const offset=free*Math.sin(Math.min(1.48,Math.max(-1.48,(X-1200)*lens*distance/free+pan)));
      const left=-free-offset,top=H*center-h*focus;
      if(top>=H)return;
      c.drawImage(img,left,top,w,h);
      if(id==='tibet'){
        // Durchgehende Himmelsfarbe bis zwei Pixel unter den Bildanfang.
        // Ein einziger Verlauf verhindert Streifen am oberen Bildrand.
        const end=Math.max(.5,top+h*.117);
        const sky=c.createLinearGradient(0,0,0,end);
        sky.addColorStop(0,'#061b40');
        const seam=clamp((top+2)/end);
        sky.addColorStop(seam*.6,'#0e305a');
        sky.addColorStop(seam,'#184572');
        sky.addColorStop(1,'#18457200');
        c.fillStyle=sky;c.fillRect(0,0,W,end+1);
      }
    }
    function ranges(){
      // Mit der Flughöhe wandert die Sichtlinie nach unten. Keine Fahrt
      // wechselt per Überblendung zu einer anderen Bergaufnahme.
      horizon=H*(.51+.116*rise+.116*wide);
      chain('tibet',1.68-.45*wide,.326+.102*rise+.141*wide,.022,.105);
      chain('pass',1.65-.22*wide,.567+.224*rise+.57*wide,.085,.38,.28);
      chain('ice',1.78-.25*wide,.702+.38*rise+.73*wide,.172,.685,.61);
    }
    // Das Firnfeld ist eine dritte, flachere Projektion vor dem Tal.
    // Es liegt unter beiden Pässen und verschwindet beim Aufstieg.
    function glacier(){
      const at=ground-H*.064;
      if(at>H*1.24)return;
      const snow=ridge('ochre');
      if(!snow)return;
      const w=W*1.68,h=w*.294,left=(W-w)*(.5+.47*Math.sin((X-180)/880));
      const top=at-h*.48;
      c.save();
      c.translate(left+w,top);c.scale(-1,1);
      c.drawImage(snow,0,0,w,h);
      if(h+top<H){
        c.fillStyle='#132e57';c.fillRect(0,h-1,w,H-top-h+1);
      }
      c.restore();
    }
    function pass(q){
      const a=x(q.x-q.r),w=q.r*2*k,h=k*q.h;
      if(a>W||a+w<0||y(q.h)>H+6)return;
      const img=ridge(q.art);if(!img?.width)return;
      const [left,foot]=q.contour[0],right=q.contour.at(-1)[0];
      const px=w/(right-left),py=h/(foot-q.crest);
      c.save();c.beginPath();c.moveTo(a,ground+.4);
      for(const [u,v] of q.contour)c.lineTo(a+(u-left)*px,ground+(v-foot)*py);
      c.lineTo(a+w,ground+.4);c.closePath();c.clip();
      // Der Sicherheitsrand liegt innerhalb des Gesteins. Kein fremder
      // Himmel kann an einer der beiden Silhouetten hängen bleiben.
      c.drawImage(img,a-left*px,ground-(foot+3)*py,690*px,232*py);
      c.fillStyle=gradient(ground-h,ground,'#5480ae0c','#0c296c14','#19285066');
      c.fillRect(a,ground-h,w,h+.7);c.restore();
    }
    function stratus(id,edge,ref,scale,shift){
      if(edge>1.47)return;
      const img=ridge(id);if(!img)return;
      const w=Math.max(W*scale,H*(scale+1.11)),h=w*img.height/img.width;
      const left=(W-w)*(.5+.473*Math.sin(shift));
      c.drawImage(img,left,H*edge-h*ref,w,h);
    }
    function clouds(front){
      if(!bank)return;
      // Eine Wolkendecke steigt von unten zwischen die Bergketten.
      // Im Durchstieg zieht ein näherer Saum kurz vor der Gondel vorbei.
      const level=(alt-555)/1650;
      const edge=.56+.065*wide+.4*level+.93*(1-bank);
      if(!front){
        stratus('cloud1',edge,.263,1.51,(X-2100)/3140+t*.003);
        stratus('cloud3',edge+.112,.327,1.78,(X-2900)/2100+t*.005);
      }else{
        const near=edge+.102+.114*wide-.239*Math.sin(Math.PI*bank);
        stratus('cloud2',near,.42,1.96,(X-2130)/1370+t*.009);
        c.save();c.globalAlpha=.83*Math.sin(Math.PI*bank);
        c.fillStyle=gradient(0,H,'#bed2ef00','#ffebdeb0','#cfddf6f5','#8c9dcaab');
        c.fillRect(0,0,W,H);c.restore();
      }
    }
    function draw(w,h,g){
      W=w;H=h;ground=H*.5+A*k;lens=HB.abq.projection.lens(W,H);
      alt=g?.st.balloon.altitude??0;expression=g?.expression??.5;
      age=g?HB.abq.score.evening(g):-1;
      wide=age<0?0:smooth(age/(reduced?1:13.6))*smooth((alt-180)/295);
      rise=smooth((alt-45)/480);
      bank=smooth((alt-317)/193)*(age<0?smooth((X-1670)/540):1);
      light.day=1-smooth((age-9)/52)*.84;light.warmth=1.05-.64*(1-light.day);
      c.save();ranges();
      // Sobald die Decke geschlossen ist, kann der Kamerarückzug keine
      // am Talboden stehenden Objekte wieder vor den Horizont holen.
      if(bank<.997)glacier();
      dusk.sky(c,W,H,age,bank,expression);
      if(bank<.997)for(const q of L.hills)pass(q);
      clouds(false);c.restore();
    }
    function drawFront(){
      c.save();clouds(true);
      const top=ground+.03*H;
      if(top<H && bank<.997){
        c.fillStyle=gradient(top,H,'#1d305000','#25396298','#060f23');c.fillRect(0,top,W,H-top);
      }
      c.restore();dusk.tint(c,W,H,age);
      c.save();c.globalAlpha=.035;c.fillStyle=stock;c.fillRect(0,0,W,H);c.restore();
    }
    return {light,get obscured(){return bank>.94;},get horizon(){return horizon;},setTime(s){t=reduced?0:s;light.t=t;},setCamera(u,a,z){X=u;A=a;k=z;},setRiver(){},update(){},draw,drawFront};
  }
  HB.abq.mountains={createScene};
})(globalThis.HB);
