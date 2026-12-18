// Die Sonde misst eine Schicht zuerst. Erst dann erscheint sie im Querschnitt.
// Alle Längen beziehen sich auf die Flugwelt. Die alte Spur ist ein echter Flug.
(function(HB) {
  'use strict';
  const T=HB.abq.tune, K=T.survey;
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const clamp=x=>Math.min(1,Math.max(0,x));
  function pulse(g) {
    if(g.L.lesson || g.phase==='done')return;
    g.scan={at:g.st.balloon.x,age:0};
  }
  function tick(g,dt) {
    if(g.phase!=='done') {
      g.airTime=(g.airTime||0)+dt;
      g.air??=[];
      for(const [i,u] of Object.entries(g.known))g.air[i]=(g.air[i]||0)+u*dt*g.L.timeScale;
    }
    if(!g.scan)return;
    g.scan.age+=dt;
    if(g.scan.age>K.hold || g.phase==='done')g.scan=null;
  }
  // Messung in der Höhe, Bewegung in der Welt. Das Korn in der eigenen
  // Schicht bleibt beim Mitfahren fast stehen, Gegenwind zieht vorbei.
  function currents(c,g,W,H,V) {
    if(reduced || !g.air)return;
    const f=T.flow,k=V.cam().ppm;
    const period=f.spacing*k;
    c.save();c.lineCap='round';
    for(const [index,u] of Object.entries(g.known)) {
      if(Math.abs(u)<T.wind.calm)continue;
      const i=Number(index);
      const x0=g.air[i]+f.spacing*((i*K.stagger)%1);
      const [x,y]=V.toScreen(x0,(i+.5)*T.wind.band,W,H);
      if(y<-period || y>H)continue;
      const ink=y>V.horizon();
      const near=Math.abs(g.st.balloon.altitude-(i+.5)*T.wind.band)<T.wind.band;
      c.strokeStyle=c.fillStyle=ink?K.outline:K.wind;
      c.lineWidth=f.stroke;
      for(let j=Math.floor(-x/period);j<=(W-x)/period;j++){
        const a=x+j*period, phase=g.airTime*f.rate+j*13.7+i*47;
        const alpha=Math.pow(.5+.5*Math.sin(phase),2);
        c.globalAlpha=alpha*(near?f.near:g.phase==='scout'?f.scout:f.opacity);
        if(c.globalAlpha<.018 || a<60)continue;
        const row=y+Math.sin(j*23+i*7)*k*f.jitter;
        const len=u*k*f.tail;
        c.beginPath();c.moveTo(a-len,row);c.lineTo(a,row);c.stroke();
        c.beginPath();c.arc(a,row,f.head,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
  }
  function draw(c,g,W,H,V) {
    if(!g.scan || g.replay)return;
    const {at,age}=g.scan;
    const scale=V.cam().ppm;
    const alpha=clamp((K.hold-age)/K.fade)*clamp(age/K.appear);
    const [center]=V.toScreen(at,0,W,H);
    const radius=reduced?Infinity:age*K.spread*Math.max(W,H);
    const width=Math.max(K.minWidth,K.step*scale);
    c.save();
    c.lineWidth=K.stroke; c.strokeStyle=K.wind;
    c.lineCap='round'; c.lineJoin='round';
    c.shadowColor=K.outline;c.shadowBlur=K.blur;
    for(const [index,u] of Object.entries(g.known)) {
      if(index%K.stride && Math.abs(u)>=T.wind.calm)continue;
      const z=(Number(index)+.5)*T.wind.band;
      const [x0,y]=V.toScreen(0,z,W,H);
      if(y<K.margin || y>H-K.margin)continue;
      const sign=Math.sign(u);
      const drift=reduced?0:u*age*g.L.timeScale*scale;
      const first=x0+index*width*K.stagger+drift;
      const length=Math.min(K.maxLength,K.baseLength+Math.abs(u)*K.length);
      const calm=Math.abs(u)<T.wind.calm;
      for(let x=first-Math.floor(first/width)*width-width;x<W+width;x+=width) {
        const reveal=clamp((radius-Math.abs(center-x))/width);
        if(!reveal || x<K.margin)continue;
        c.strokeStyle=y>V.horizon()?K.outline:K.wind;
        c.shadowColor=y>V.horizon()?K.wind:K.outline;
        c.globalAlpha=alpha*reveal*K.opacity;
        c.beginPath();
        if(calm)c.arc(x,y,K.point,0,Math.PI*2);
        else {
          const end=x+length*sign;
          c.moveTo(x,y); c.lineTo(end,y);
          c.moveTo(end-sign*K.head,y-K.head); c.lineTo(end,y); c.lineTo(end-sign*K.head,y+K.head);
        }
        c.stroke();
      }
    }
    const prior=g.previous;
    if(prior) {
      c.globalAlpha=alpha*K.traceOpacity;
      c.strokeStyle=K.trace;c.lineWidth=K.routeWidth;
      c.setLineDash(K.dash);c.beginPath();
      for(const q of prior.track)c.lineTo(...V.toScreen(q.x,q.alt,W,H));
      c.stroke();
      c.setLineDash([]);
      for(const q of prior.turns) {
        const [x,y]=V.toScreen(q.x,q.alt,W,H);
        c.beginPath();c.arc(x,y,K.fix,0,Math.PI*2);c.stroke();
      }
    }
    c.restore();
  }
  function remember(g) {
    const turns=[];
    if(g.marker?.landed)turns.push({x:g.marker.x,alt:0});
    if(g.result.reason==='landed')turns.push({x:g.result.x,alt:0});
    return {track:g.track,turns,result:g.result};
  }
  HB.abq.survey={draw,currents,pulse,tick,remember};
})(globalThis.HB);
