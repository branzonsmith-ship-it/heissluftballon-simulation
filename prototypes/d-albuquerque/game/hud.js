// Drei Stempel auf einer Fahrkarte. Das gleiche Zeichen hängt direkt am Ziel.
(function (HB) {
  'use strict';
  const P=HB.abq.paper, S=HB.abq.sim, ink='#192538', paper='#fff3d4', red='#d33229', gold='#ffbe37';
  const F=HB.abq.tuning.cues;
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
      if(i===0&&g.marker?.landed&&!hit)line(c,red,3,[x-16,38],[x+16,10]);
      if(hit)line(c,paper,3,[x+10,34],[x+14,38],[x+22,28]);
    }
    c.restore();
  }
  function beacon(c,g,W,H,V,o) {
    if (g.phase==='done')return;
    const [px,py]=V.toScreen(o.x,o.h,W,H);
    const inset=g.phase==='scout'?30:W<560?72:102, sz=H<440?14:19;
    const edge=px<inset||px>W-45||py>H*0.8;
    const [basket]=V.toScreen(g.st.balloon.x,0,W,H);
    const near=!edge && g.phase==='fly' && Math.abs(px-basket)<V.playerSize()*10+sz && g.st.balloon.altitude<o.h+42;
    const x=clamp(px+(near?(o.i===1?-1:1)*(sz+V.playerSize()*11):0),inset,W-45);
    const bottom=H*0.71;
    const y=edge?(px<inset||px>W-45?H*0.42:bottom):py-40-Math.sin(g.phaseT*F.bobHz)*F.bob;
    const col=[red,gold,'#1b7355'][o.i];
    if(o.i===1 && px>=20 && px<=W-20 && py<=H*0.8) {
      // Der Ring selbst ist der Fangbereich. Der Korbboden muss ihn schneiden.
      // Das Schlüsselsymbol wird auch beim Erkunden direkt am Pfahl gezeichnet.
      return;
    }
    if(!edge)line(c,paper,3,[x,y],[px,py-4]);
    else {
      const theta=px<inset?Math.PI:px>W-45?0:Math.PI/2;
      const ax=x+(sz+13)*Math.cos(theta),ay=y+(sz+13)*Math.sin(theta);
      arrow(c,ax,ay,theta,16,ink,6); arrow(c,ax,ay,theta,16,paper,3);
    }
    disk(c,x,y,sz,col,2.4); icon(c,o.i,x,y,sz*0.63,o.i===1?ink:paper);
    if(g.phase==='scout') {
      // Ein Schleifenband fällt auf das Kreuz. Kein Leseschritt vor dem ersten Druck.
      const [home,base]=V.toScreen(g.L.field.x0,0,W,H);
      // Kleines Wimpelzeichen am linken Rand der Startwiese. Alle drei Stempel haben ein Gegenstück.
      const size=Math.min(F.flagSize,W*0.029);
      line(c,ink,2,[home,base],[home,base-size*1.6]);
      disk(c,home,base-size*1.75,size,'#176448',1.5);
      icon(c,2,home,base-size*1.75,size*0.65,paper);
      const q=(g.phaseT*F.ribbonRate)%1, a=1-q;
      c.save(); c.globalAlpha=Math.min(1,q*7,a*6);
      c.translate(x+a*F.ribbonShift,y-sz-5-a*F.ribbonFall);
      line(c,paper,5,[0,0],[5,-8],[1,-15],[8,-25]); line(c,red,2.5,[0,0],[5,-8],[1,-15],[8,-25]);
      disk(c,0,0,4.5,red,1.6); c.restore();
    }
  }
  // Farbe bezeichnet nur die Windschicht. Die Pfeilspitze trägt die Richtung.
  function arrow(c,x,y,theta,len,color,weight=3) {
    c.save(); c.translate(x,y); c.rotate(theta);
    const h=Math.min(len*0.4,6);
    line(c,color,weight,[-len/2,0],[len/2,0]);
    line(c,color,weight,[len/2-h,-h*0.8],[len/2,0],[len/2-h,h*0.8]);
    c.restore();
  }
  function winds(c,g,W,H,V) {
    const b=g.st.balloon, n=S.BANDS, tiny=W<560, width=tiny?28:40, x=tiny?23:39;
    const step=Math.min(F.rung,H*F.rungRatio), y=H*F.base, top=y-n*step;
    const dir=v=>Math.abs(v)<F.calm?0:Math.sign(v);
    const color=d=>d>0?'#225481':d<0?'#a13229':'#58526b';
    c.save();
    c.fillStyle='#192538a8'; c.fillRect(x-width/2,top-5,width,y-top+10);
    for(let i=0;i<n;i++) {
      const wind=g.known[i], cy=y-(i+0.5)*step;
      if(wind==null) { disk(c,x,cy,1.35,'#fff3d4a0'); continue; }
      const d=dir(wind);
      c.fillStyle=color(d);
      c.fillRect(x-width/2,cy-step*0.5,width,step+0.5);
      if(!d)line(c,paper,1.5,[x-4,cy],[x+4,cy]);
      else if(step>11 || i%2===0)arrow(c,x,cy,d>0?0:Math.PI,tiny?12:16,paper,1.85);
    }
    const now=S.windAt(g,b.x,b.altitude), d=dir(now);
    const yy=y-step*clamp(b.altitude/S.BAND,0,n);
    c.fillStyle=paper; c.fillRect(x-width*0.64,yy-11,width*1.28,22);
    if(d)arrow(c,x,yy,d>0?0:Math.PI,width*0.74,color(d),3.7);
    else line(c,ink,3,[x-6,yy],[x+6,yy]);
    c.restore();
    if(g.phase!=='fly')return;
    // In Korbnähe: ein waagrechter Windpfeil und ein unabhängiges Lot für die Steigrate.
    const [bx,by]=V.toScreen(b.x,b.altitude,W,H);
    const s=V.playerSize(), u=bx+(9*s+23);
    const v=by-Math.max(s*13,57);
    const current=Math.abs(b.vy)>F.deadzone;
    const len=clamp(Math.abs(b.vy)*F.riseScale,F.minArrow,F.maxArrow);
    const dot=current?v-Math.sign(b.vy)*(len/2+6):v;
    if(current) {
      arrow(c,u,dot,-Math.sign(b.vy)*Math.PI/2,len,ink,6);
      arrow(c,u,dot,-Math.sign(b.vy)*Math.PI/2,len,paper,3);
    }
    disk(c,u,v,3,ink,1.3);
    // Waagrechter Pfeil unterhalb der senkrechten Anzeige, auch bei Drift gegen den Wind.
    const wy=v+F.maxArrow+17;
    if(d) {
      arrow(c,u,wy,d>0?0:Math.PI,F.windLength,ink,6.2);
      arrow(c,u,wy,d>0?0:Math.PI,F.windLength,'#ffdc7f',3.3);
    } else {
      line(c,ink,6,[u-6,wy],[u+6,wy]); line(c,paper,3,[u-6,wy],[u+6,wy]);
    }
  }
  function aim(c,g,W,H,V) {
    if(g.phase!=='fly'||g.marker||g.aid.aim===null)return;
    const dist=g.aid.aim-g.L.target.x;
    if(Math.abs(dist)>HB.abq.tuning.lesson.showAim)return;
    const [x,y]=V.toScreen(g.aid.aim,0,W,H);
    if(y>H*0.84 || x<0 || x>W)return;
    const [bx,by]=V.toScreen(g.st.balloon.x,g.st.balloon.altitude,W,H);
    const hit=Math.abs(dist)<=g.L.target.r;
    c.save();
    c.strokeStyle=hit?'#fff5b4':'#ffecd9';c.lineWidth=2.7;
    c.setLineDash([6,7]);c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(bx+(x-bx)*0.28,by+5,x,y);c.stroke();
    c.restore();
    disk(c,x,y,hit?8:6,hit?'#13844c':red,2);
  }
  function draw(c,g,W,H,V) {
    c.save(); c.lineCap=c.lineJoin='round';
    const o=goal(g);
    ticket(c,g,W,H,o); winds(c,g,W,H,V); beacon(c,g,W,H,V,o); aim(c,g,W,H,V);
    c.restore();
  }
  HB.abq.hud={draw,goal,icon};
})(globalThis.HB=globalThis.HB||{});
