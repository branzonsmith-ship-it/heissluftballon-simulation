// Drei Stempel auf einer Fahrkarte. Das gleiche Zeichen hängt direkt am Ziel.
(function (HB) {
  'use strict';
  const P=HB.abq.paper, S=HB.abq.sim, ink='#192538', paper='#fff3d4', red='#d33229', gold='#ffbe37';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function line(c,col,w,...pts) {
    c.beginPath(); for(const [x,y] of pts)c.lineTo(x,y);
    c.strokeStyle=col; c.lineWidth=w; c.stroke();
  }
  function disk(c,x,y,r,col,edge=0) {
    P.cut(c,k=>k.arc(x,y,r,0,Math.PI*2),col,{border:edge,edge:paper,tone:false,sy:3,sx:2});
  }
  function icon(c,i,x,y,s,col) {
    c.save(); c.translate(x,y); c.scale(s,s);
    if(i===0) {
      line(c,col,0.42,[-0.74,-0.68],[0.74,0.68]);
      line(c,col,0.42,[0.74,-0.68],[-0.74,0.68]);
    } else if (i===1) {
      c.rotate(-0.55); c.strokeStyle=col; c.lineWidth=0.28;
      c.beginPath(); c.arc(-0.52,0,0.46,0,Math.PI*2); c.stroke();
      line(c,col,0.29,[0,0],[1,0],[1,0.46]); line(c,col,0.26,[0.53,0],[0.53,0.3]);
    } else {
      line(c,col,0.2,[-0.53,0.88],[-0.53,-0.88]);
      c.fillStyle=col; c.beginPath(); c.moveTo(-0.53,-0.9); c.lineTo(1,-0.43); c.lineTo(-0.53,0.07); c.fill();
      line(c,col,0.2,[-0.96,0.88],[0.67,0.88]);
    }
    c.restore();
  }
  function goal(g) {
    if(!g.marker || !g.marker.landed) return {i:0,x:g.L.target.x,h:0};
    if(!g.key) return {i:1,x:g.L.pole.x,h:g.L.pole.h};
    return {i:2,x:0,h:0};
  }
  function ticket(c,g,W,H,o) {
    const small=W<600 || H<440;
    c.save(); c.translate(small?12:24,small?12:22); c.rotate(-0.022);
    const s=small?Math.min(0.65,W/635):1;
    c.scale(s,s);
    c.shadowColor='#17233677'; c.shadowOffsetY=3;
    c.fillStyle=paper; c.font='900 29px Georgia,serif'; c.fillText('ALBUQUERQUE',0,24);
    c.font='bold 11px sans-serif'; c.fillText('N E W   M E X I C O     /     D I E   B O X',2,43);
    c.restore();
    c.save();
    const scale=small?Math.min(0.75,W/550):1;
    c.translate(W-(small?56:75)-174*scale,small?10:17); c.rotate(0.018); c.scale(scale,scale);
    c.fillStyle='#19253877';c.fillRect(2,4,174,48);
    c.fillStyle=paper; c.fillRect(0,0,174,48);
    for(let i=0;i<3;i++){
      const x=27+i*60, active=i===o.i && !g.result, hit=[g.marker?.landed && g.marker.dist<=g.L.target.r,g.key,g.result?.home][i];
      if(i) line(c,'#b39871',2,[x-37,24],[x-24,24],[x-28,20]);
      if(hit || active)disk(c,x,24,19,hit?'#1e775b':i===1?gold:red);
      icon(c,i,x,24,12,hit||active&&i!==1?paper:ink);
      if(hit)line(c,paper,3,[x+10,34],[x+14,38],[x+22,28]);
    }
    c.restore();
  }
  function beacon(c,g,W,H,V,o) {
    if (g.phase==='done')return;
    const [px,py]=V.toScreen(o.x,o.h,W,H), edge=px<39||px>W-39||py>H*0.8;
    const x=clamp(px,39,W-39), sz=H<440?14:19;
    const y=edge?H*0.38:py-38-Math.sin(g.phaseT*4)*3;
    const col=[red,gold,'#1b7355'][o.i];
    if(!edge)line(c,paper,3,[x,y],[x,py-4]);
    else {
      const d=px<39?-1:px>W-39?1:0;
      line(c,paper,4,[x+d*(sz+12)-5,y+(d? -6:sz+5)],[x+d*(sz+17),y+(d?0:sz+11)],[x+d*(sz+12)+(d? -5:5),y+(d?6:sz+5)]);
    }
    disk(c,x,y,sz,col,2.4); icon(c,o.i,x,y,sz*0.63,o.i===1?ink:paper);
    if(g.phase==='scout') {
      // Ein Schleifenband fällt auf das Kreuz. Kein Leseschritt vor dem ersten Druck.
      const q=(g.phaseT*0.52)%1, a=1-q;
      c.save(); c.globalAlpha=Math.min(1,q*7,a*6);
      c.translate(x+a*33,y-sz-5-a*65);
      line(c,paper,5,[0,0],[5,-8],[1,-15],[8,-25]); line(c,red,2.5,[0,0],[5,-8],[1,-15],[8,-25]);
      disk(c,0,0,4.5,red,1.6); c.restore();
    }
  }
  function winds(c,g,W,H,V) {
    const y=H*0.64, n=HB.abq.sim.BANDS, step=Math.min(15,H*0.029);
    for (let i=0;i<n;i++) {
      const v=g.known[i], cy=y-i*step;
      if(v==null)disk(c,26,cy,1.8,paper);
      else {
        const d=Math.sign(v);
        line(c,paper,2.5,[16,cy],[36,cy]);
        if(Math.abs(v)>1)line(c,paper,2.5,[26+d*6,cy-4],[26+d*11,cy],[26+d*6,cy+4]);
      }
    }
    const b=g.st.balloon;
    disk(c,46,y-step*clamp(b.altitude/S.BAND,0,n-1),4,red,1);
    if(g.phase==='fly'){
      const [x0,y0]=V.toScreen(b.x,b.altitude,W,H);
      const x=x0+52,dy=clamp(-b.vy*10,-40,40);
      line(c,ink,4,[x,y0-30],[x,y0-30+dy]);
    }
  }
  function draw(c,g,W,H,V) {
    c.save(); c.lineCap=c.lineJoin='round';
    const o=goal(g);
    ticket(c,g,W,H,o); winds(c,g,W,H,V); beacon(c,g,W,H,V,o);
    c.restore();
  }
  HB.abq.hud={draw,goal};
})(globalThis.HB=globalThis.HB||{});
