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
    if(!g.scan)return;
    g.scan.age+=dt;
    if(g.scan.age>K.hold || g.phase==='done')g.scan=null;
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
  HB.abq.survey={draw,pulse,tick,remember};
})(globalThis.HB);
