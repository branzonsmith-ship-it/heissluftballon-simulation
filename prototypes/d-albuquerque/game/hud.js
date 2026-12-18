// Instrumente in der Bildebene. Messwerte und Zielhöhe haben verschiedene Zeiger.
(function (HB) {
  'use strict';
  const T = HB.abq.tune, S = HB.abq.sim, C = T.cue;
  const white = '#fffdf5', ink = '#151d29', amber = '#ffd36e';
  const font = ' "Helvetica Neue",Helvetica,Arial,sans-serif';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const decimal = x => x.toFixed(1).replace('.', ',');
  function line(c,x,y,u,v) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.stroke();
  }
  function arrow(c,x,y,dx,dy,head) {
    c.save(); c.translate(x,y); c.rotate(Math.atan2(dy,dx));
    const len=Math.hypot(dx,dy);
    line(c,0,0,len,0);
    c.beginPath(); c.moveTo(len-head,-head*.62); c.lineTo(len,0); c.lineTo(len-head,head*.62); c.stroke();
    c.restore();
  }
  function wind(c,x,y,u,w) {
    if(Math.abs(u)<T.wind.calm) {
      c.beginPath(); c.arc(x,y,1.8,0,Math.PI*2); c.stroke(); return;
    }
    const length = Math.sign(u)*w*(.44+.56*Math.min(1,Math.abs(u)/T.wind.fullArrow));
    arrow(c,x-length/2,y,length,0,Math.min(w*.22,5));
  }
  function ladder(c,g,W,H,trim,details) {
    const b=g.st.balloon, small=W<T.art.compact;
    const x=small?16:Math.max(28,W*.032), y=C.base*H, h=Math.min(C.span,H*C.ruler);
    const step=h/S.BANDS, pos=y-h*clamp(b.altitude/(S.BANDS*S.BAND),0,1);
    c.save();
    c.shadowColor='#081025ed'; c.shadowBlur=3;
    c.lineWidth=1; c.strokeStyle=c.fillStyle=white;
    const levels = Math.min(S.BANDS, Math.max(C.minTicks, Object.keys(g.known).length,
      Math.ceil(b.altitude/S.BAND),trim && g.phase==='fly'?Math.ceil(trim.target/S.BAND):0));
    c.globalAlpha=.52; line(c,x,y-levels*step,x,y);
    for(let i=0;i<=levels;i++) {
      const row=y-i*step;
      c.globalAlpha=.7; line(c,x,row,x+(i%4?4:9),row);
      if(g.known[i]==null || Math.abs(row-step/2-pos)<step*.65)continue;
      c.globalAlpha=.86; wind(c,x+22,row-step/2,g.known[i],C.windWidth);
    }
    c.globalAlpha=1;
    if(trim && g.phase==='fly') {
      const target=y-h*clamp(trim.target/(S.BANDS*S.BAND),0,1);
      c.fillStyle=amber;
      c.beginPath(); c.moveTo(x-1,target); c.lineTo(x-8,target-3.5); c.lineTo(x-8,target+3.5); c.fill();
    }
    c.fillStyle=white; c.lineWidth=1.6;
    line(c,x-3,pos,x+8,pos);
    wind(c,x+22,pos,S.windAt(g,b.x,b.altitude),C.windWidth+3);
    c.font='500 '+(small?14:16)+'px'+font;
    c.fillText(Math.round(b.altitude)+' m',x+39,pos);
    if(details) {
      const u=S.windAt(g,b.x,b.altitude);
      c.font='400 '+(small?11:13)+'px'+font;
      const rows=['Innen    '+decimal(b.innerTemp-273.15)+' °C',
        'Wind    '+(u<0?'← ':'→ ')+decimal(Math.abs(u))+' m/s',
        'Vertikal    '+(b.vy>0?'+':'')+decimal(b.vy)+' m/s'];
      if(trim && g.phase==='fly') rows.push('Soll    '+Math.max(0,trim.target)+' m');
      if(g.phase==='scout' && g.latest) {
        const {from,to,dx,dt,u}=g.latest;
        rows.length=0;
        rows.push('Sonde    '+from+'–'+to+' m',
          'Drift    '+(dx>0?'+':'')+decimal(dx)+' m in '+decimal(dt)+' s',
          'Mittelwind    '+(u<0?'← ':u>0?'→ ':'')+decimal(Math.abs(u))+' m/s');
        const turn=S.reversal(g);
        if(turn)rows.push('Gegenwind ab Schicht '+turn.above.from+'–'+turn.above.to+' m');
      }
      const start = y - h - rows.length * 17;
      const atRight = start < 64;
      if (atRight) c.textAlign = 'right';
      rows.forEach((v,i)=>c.fillText(v,atRight?W-x:x,(atRight?66:start)+i*(small?15:17)));
    }
    c.restore();
  }
  function motion(c,g,W,H,V) {
    const b=g.st.balloon, [x,y]=V.toScreen(b.x,b.altitude,W,H);
    const scale=V.playerScale(g,W,H), u=S.windAt(g,b.x,b.altitude);
    // Zwei unabhängige Messungen. Der Korb kann bei der Umkehr noch gegen den örtlichen Wind treiben.
    const onSalt=y-scale*9>V.horizon()+C.darkThreshold;
    c.save(); c.strokeStyle=onSalt?ink:white; c.lineWidth=C.lineWidth;
    c.shadowColor=onSalt?white:'#071228'; c.shadowBlur=3;
    wind(c,x+(Math.sign(u)||1)*(scale*8+C.windOffset),y-scale*9,u,C.windWidth*C.arrowScale);
    c.strokeStyle=white; c.shadowColor='#071228';
    if(Math.abs(b.vy)>C.verticalDeadband) {
      const len=C.liftScale*(.6+Math.min(1,Math.abs(b.vy)/C.verticalMax));
      arrow(c,x,y-24*scale-7-(b.vy<0?len:0),0,-Math.sign(b.vy)*len,4.5);
    }
    c.restore();
  }
  function destination(c,g,W,H,V,aim) {
    const L=g.L,b=g.st.balloon;
    if((g.marker && !g.marker.landed) || aim?.hit) return;
    const drop=L.target && !g.marker && !(L.leg && b.x>L.target.x+L.target.r);
    const target=drop ? L.target : {x:(L.field.x0+L.field.x1)/2};
    const [x,y]=V.toScreen(target.x,target.h||0,W,H);
    const [bx,by]=V.toScreen(b.x,b.altitude,W,H);
    const small=W<T.art.compact, reach=small?C.compactLeader:C.leader;
    const low=H-Math.max(76,H*.14);
    const px=clamp(x,C.cueMargin,W-C.cueMargin), py=Math.min(y-reach,low);
    const onScreen=x===px && y<=low+reach;
    if(drop && !onScreen && y<=low+reach && x>=-L.target.r*V.cam().ppm*.6 && x<=W+L.target.r*V.cam().ppm*.6)return;
    if(onScreen && Math.abs(px-bx)<V.playerScale(g,W,H)*9+14 && by>=py-7)return;
    const label=drop?'Abwurf':'Landung';
    c.save(); c.textAlign='center'; c.font='500 '+(small?12:14)+'px'+font;
    const light=(onScreen?py-8:Math.min(H*.68,py))<V.horizon();
    if(onScreen && !light && py-8<V.horizon()+6) {
      // Am Ufer liegt die Schrift auf dem hellen Sand.
      c.translate(0,6);
    }
    c.strokeStyle=c.fillStyle=light?white:ink; c.lineWidth=1.2;
    c.shadowColor=light?'#061531':'#ffedd2';c.shadowBlur=3;
    if(!onScreen) {
      const dir=x<px?-1:1;
      const Y=Math.min(H*.68,py);
      if(x===px) arrow(c,px,Y,0,15,4);
      else arrow(c,px-dir*15,Y,dir*16,0,4);
      const middle=clamp(px-dir*54,55,W-55);
      if(drop && x!==px) {
        c.lineWidth=C.targetStroke;c.strokeStyle=C.targetColor;
        for(const sign of [-1,1])line(c,middle-C.targetWidth,Y-sign*C.targetHeight,middle+C.targetWidth,Y+sign*C.targetHeight);
      } else c.fillText(label,middle,Y-1);
    } else {
      const top=py-8;
      if(Math.abs(x-bx)>54 || by<top-12)c.fillText(label,clamp(x,46,W-46),top);
      if(drop) {
        const t=(g.phaseT/C.dropCycle)%1;
        const yy=py+(reach-16)*t*t;
        c.globalAlpha=1-t**4;
        arrow(c,x,yy,0,10,3.8);
      } else line(c,x,py,x,y-11);
    }
    c.restore();
  }
  function sight(c,g,W,H,V,aim) {
    const b=g.st.balloon,[x,y]=V.toScreen(aim.x,0,W,H),[bx,by]=V.toScreen(b.x,b.altitude,W,H);
    if(y>H-T.camera.shortFloor)return;
    c.save(); c.lineWidth=1.2; c.strokeStyle=ink; c.setLineDash([2,4]); line(c,bx,by,x,y);
    c.setLineDash([]); c.lineWidth=1.7; c.beginPath(); c.ellipse(x,y,C.aimRadius,C.aimRadius*.52,0,0,Math.PI*2);
    c.fillStyle=aim.hit?amber:white; c.fill(); c.stroke();
    if(aim.hit) {
      c.textAlign='center'; c.font='600 14px'+font; c.fillStyle=ink;
      c.shadowColor=white;c.shadowBlur=3;c.fillText('M',x,y-17);
    }
    c.restore();
  }
  function draw(c,g,W,H,V,aim,trim,details) {
    if(g.phase==='done')return;
    if(g.replay) { motion(c,g,W,H,V); return; }
    c.save(); c.textBaseline='middle'; c.textAlign='left';
    ladder(c,g,W,H,trim,details);
    if(g.phase==='fly')motion(c,g,W,H,V);
    if(!g.L.lesson && !g.L.free)destination(c,g,W,H,V,aim);
    if(aim)sight(c,g,W,H,V,aim);
    c.restore();
  }
  HB.abq.hud={draw};
})(globalThis.HB);
