// Eine Aufnahme pro Fernsicht. Wasser, Ufer, der eigene Boden und die Steine
// davor sitzen in eigenen Entfernungen. Ein Richtungswechsel ist umkehrbar.
(function(HB) {
  'use strict';
  const {tune:T,paper}=HB.abq,K=T.evening;
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  function shade(c,y,h,colors) {
    const fill=c.createLinearGradient(0,y,0,y+Math.max(1,h));
    colors.forEach((v,i)=>fill.addColorStop(i/(colors.length-1),v));
    return fill;
  }
  function prepare(img,place) {
    const plate=document.createElement('canvas'),ctx=plate.getContext('2d');
    const w=plate.width=img.width,h=img.height;
    plate.height=h*2;
    ctx.drawImage(img,0,h);
    ctx.globalCompositeOperation='destination-in';
    const mask=ctx.createLinearGradient(0,h,0,h*2);
    mask.addColorStop(0,'transparent');mask.addColorStop(.065,'#000');
    mask.addColorStop(place.axis+.043,'#000');mask.addColorStop(place.cut,'transparent');
    ctx.fillStyle=mask;ctx.fillRect(0,h,w,h);
    // Das Licht der obersten Pixel setzt sich im Hochformat nach oben fort.
    // Erst mitteln, damit keine senkrechten Streifen im Himmel entstehen.
    const strip=document.createElement('canvas');
    strip.width=32;strip.height=1;
    const band=strip.getContext('2d');
    band.imageSmoothingQuality='high';
    band.drawImage(img,0,0,w,14,0,0,32,1);
    ctx.globalCompositeOperation='destination-over';
    ctx.drawImage(strip,0,0,w,h*1.085);
    return plate;
  }
  function create(place) {
    const coast=place.art==='arch',valley=place.art==='valley';
    const rng=paper.rng(K.seed),stars=[],pebbles=[];
    let plate;
    for(let i=0;i<K.stars;i++)stars.push([rng(),rng()*.45,rng()**4]);
    // Kleine Bodenmerkmale machen sogar eine langsame Drift sichtbar.
    for(let i=0;i<420;i++){
      const depth=rng()*1.08-.57;
      pebbles.push({x:rng()*1060,depth,size:.3+4*rng()**7,light:rng()>.5});
    }
    pebbles.sort((a,b)=>b.depth-a.depth);
    function draw(c,W,H,project,sun,floor,fallback) {
      const img=HB.abq.images[place.art];
      if(!img?.ready)return fallback();
      plate??=prepare(img,place);
      const p=project(0,0,K.depth);
      const w=Math.max(W*1.14,H*1.42,Math.min(W*1.46,H*(valley?1.77:1.98))),h=w*img.height/img.width;
      const x=clamp(W*.5-place.center*w,W-w+2,-2),y=p.y-h*place.axis;
      // Das entfernte Motiv nähert sich dem Bildrand, ohne dass derselbe
      // Gipfel ein zweites Mal durchs Bild läuft.
      const shift=p.x-W*.5,limit=Math.max(.1,shift<0?x+w-W:-x);
      const left=x+Math.tanh(shift/limit)*limit;
      c.fillStyle=shade(c,0,Math.max(50,y+h*.35),[place.zenith,place.sky]);c.fillRect(0,0,W,H);
      c.fillStyle=shade(c,p.y,Math.max(H*.105,floor-p.y),place.foot);
      c.fillRect(0,p.y-1,W,H);
      c.drawImage(plate,left,y-h,w,h*2);
      // Der Himmel über der Aufnahme läuft ohne Kante in die Dämmerung.
      c.fillStyle=shade(c,0,H*.39,[place.zenith+'ea',place.zenith+'65',place.zenith+'00']);
      c.fillRect(0,0,W,H*.39);
      HB.abq.flock.draw(c,project,sun.t,W);
      if(!sun.night)return;
      c.save();
      c.globalAlpha=sun.night;
      c.fillStyle=shade(c,0,p.y,['#030b24f7','#1b2354c7','#56304670','#101b47bf']);
      c.fillRect(0,0,W,H);
      const drift=project(0,0,.998).x-W*.5;
      const line=Math.max(.08,Math.min(.4,(y+h*(valley?.085:.24))/H));
      for(const [u,v,r] of stars){
        const x=((u*W+drift)%W+W)%W;
        const height=v*line/.45;
        const fade=clamp((line-height)*15,0,1);
        c.globalAlpha=sun.night**2*fade*(.37+r*.57);
        c.fillStyle='#fffbec';
        c.fillRect(x,H*height,.65+r,.65+r);
      }
      c.restore();
    }
    function shore(c,W,H,project,sun,floor) {
      const p=project(0,0,.6),k=p.k;
      const wave=(x)=>Math.sin(x*.027)*2.1+Math.cos(x*.004)*7;
      const line=x=>p.y+wave((x-p.x)/k)*k;
      const time=sun.t;
      const rand=paper.rng(K.seed+1);
      c.save();
      for(let i=0;i<430;i++){
        const u=rand()*W,span=line(u)-H*place.horizon;
        const v=rand(),row=line(u)-v*span*.78;
        if(row>H || span<=0)continue;
        c.globalAlpha=(1-sun.night*.83)*Math.sin(i+time*.84)**8*(.15+.62*(u/W));
        c.fillStyle='#ffebae';
        c.fillRect(u,row,(1+rand()*13)*k,.65);
      }
      c.globalAlpha=1;
      for(const [j,color] of ['#f4fafb68','#ffeeccd5',shade(c,p.y,floor-p.y,['#bf895a','#ffdf9a','#ecbf79'])].entries()){
        c.beginPath();c.moveTo(-2,H);
        for(let x=-2;x<=W+10;x+=9){
          const swash=Math.sin(time*.82+x*.006)*2.9;
          c.lineTo(x,line(x)+k*(swash*(1-.35*j)+(j-2)*2.4));
        }
        c.lineTo(W+12,H);c.closePath();c.fillStyle=color;c.fill();
      }
      c.restore();
    }
    function ground(c,W,H,project,sun,floor) {
      if(coast)shore(c,W,H,project,sun,floor);
      c.save();
      const period=1060;
      for(const q of pebbles) {
        const p=project(q.x,0,q.depth);
        if(p.y<0 || p.y>H+18 || p.k<.08)continue;
        const step=p.k*period,s=q.size*p.k;
        // Auch beim sehr weiten Rückzug bleibt die Zahl der Steine begrenzt.
        if(step<W/8)continue;
        for(let x=p.x-Math.floor((p.x+12)/step)*step;x<W+12;x+=step) {
          c.globalAlpha=.54;c.fillStyle=place.stones[q.light?2:1];c.fillRect(x,p.y,s*2,.68);
          if(s<2.8)continue;
          const h=s*.36,side=place.side;
          c.fillStyle=place.stones[0];c.globalAlpha=.83;
          c.beginPath();c.moveTo(x-side*h*sun.run,p.y+.5);
          c.lineTo(x-s*.52,p.y);c.lineTo(x-s*.1,p.y-h);c.lineTo(x+s*.38,p.y-.77*h);
          c.lineTo(x+s*.67,p.y);c.closePath();c.fill();
          c.fillStyle=place.stones[2];c.fillRect(x+side*s*.21,p.y-h,s*.24,.6);
        }
      }
      if(sun.night) {
        const line=project(0,0,coast?.8:K.depth).y;
        c.globalAlpha=sun.night;
        c.fillStyle=shade(c,line,Math.max(40,(floor-line)*.65),['#11183400','#111836a9','#0d1633d6']);
        c.fillRect(0,line,W,H);
      }
      c.restore();
    }
    return {draw,ground};
  }
  HB.abq.vista={create};
})(globalThis.HB);
