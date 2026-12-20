// Instrumente in der Bildebene. Messwerte und Zielhöhe haben verschiedene Zeiger.
(function (HB) {
  'use strict';
  const T = HB.abq.tune, S = HB.abq.sim, C = T.instruments;
  const white = '#fffdf5', ink = '#151d29', amber = '#ffd36e';
  const motionOff=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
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
  // Im Flug genügt ein Pfeil pro zusammenhängender Strömung. Die
  // Messansicht löst dieselben Beobachtungen wieder in 25-m-Schritte auf.
  function bands(known,details) {
    const rows=[];
    for(const [i,value] of Object.entries(known)) {
      const dir=Math.abs(value)<T.wind.calm?0:Math.sign(value);
      const prev=rows.at(-1), n=Number(i);
      if(!details && prev && prev.dir===dir && prev.to===n) {
        prev.sum+=value;prev.to++;
      } else rows.push({dir,from:n,to:n+1,sum:value});
    }
    return rows;
  }
  // Ein fester Maßstab vom Start bis zur höchsten Sondenschicht. Bei flachen
  // Fenstern passt sich die Leiter an, ohne eine neue Kamerafahrt auszulösen.
  function geometry(g,W,H,V) {
    const b=g.st.balloon, small=W<T.art.compact;
    const x=small?16:Math.max(28,W*.032);
    const top=small?C.smallTop:C.top,lower=Math.max(top+1,H-T.camera.shortFloor);
    const full=Math.max((g.L.probeBands??S.BANDS)*S.BAND,b.altitude);
    const space=Math.max(1,Math.min(lower,V.launchY(W,H))-top);
    const k=g.summitAt!=null?space/full:Math.min(V.cam().ppm,space/full);
    const y=clamp(V.toScreen(b.x,b.altitude,W,H)[1]+b.altitude*k,top+full*k,lower);
    return {x,y,k,small,top,lower:y,pos:y-b.altitude*k,step:k*S.BAND};
  }
  function ladder(c,g,W,H,V,trim,details) {
    const b=g.st.balloon;
    const {x,y,k,small,top,lower,pos,step}=geometry(g,W,H,V);
    const horizon=g.L.pass || g.L.scene.evening && (g.simT/g.L.timeScale>T.evening.start+T.evening.duration*.48)?H:V.horizon()+C.shoreGap;
    function contrast(row,hot=false) {
      const sand=row>horizon;
      c.shadowColor=sand?C.lightShadow:'#081025ed';
      c.fillStyle=c.strokeStyle=hot?(sand?C.amberInk:amber):(sand?ink:white);
    }
    const levels=Math.max(1,...Object.keys(g.known).map(i=>Number(i)+1),Math.ceil(b.altitude/S.BAND));
    c.save();c.shadowColor='#081025ed';c.shadowBlur=3;
    c.lineWidth=1;c.strokeStyle=c.fillStyle=white;
    const upper=Math.max(top,y-levels*step);
    if(upper<lower){c.globalAlpha=.41;line(c,x,upper,x,lower);}
    for(let i=0;i<=levels;i++) {
      const row=y-i*step;
      if(row<top || row>lower || (!details && i%4))continue;
      contrast(row);c.globalAlpha=.6;line(c,x,row,x+(i%4?4:8),row);
    }
    const fine=details && step>=C.fineStep;
    for(const {from,to,sum} of bands(g.known,fine)) {
      const bottom=Math.min(lower,y-from*step), high=Math.max(top,y-to*step);
      if(high>=bottom)continue;
      const mid=(bottom+high)*.5;
      if(!fine && high>top){
        contrast(high);c.globalAlpha=.72;line(c,x-2,high,x+9,high);
      }
      if(Math.abs(mid-pos)<C.separation || (!fine && pos<=bottom && pos>=high))continue;
      contrast(mid);c.globalAlpha=.91;wind(c,x+22,mid,sum/(to-from),C.windWidth);
    }
    c.globalAlpha=1;
    let height=Math.round(b.altitude)+' m';
    if(trim && (details || g.phase!=='scout' || trim.target!==T.trim.lower)) {
      const target=clamp(y-Math.max(0,trim.target)*k,top,lower);
      contrast(target,true);
      c.beginPath();c.moveTo(x-1,target);c.lineTo(x-9,target-4);c.lineTo(x-9,target+4);c.fill();
      const wish=trim.target<=0?'Landung':'Ziel '+Math.round(trim.target)+' m';
      if(Math.abs(target-pos)>C.targetGap) {
        c.font='400 12px'+font;c.fillText(wish,x+39,target);
      } else if(!details) {
        const settled=trim.target>0 && Math.abs(b.altitude-trim.target)<C.settled && Math.abs(b.vy)<T.instruments.coast;
        height=settled?'Hält '+Math.round(trim.target)+' m':height+' · '+wish;
      }
    }
    contrast(pos);c.lineWidth=1.6;
    line(c,x-3,pos,x+8,pos);
    wind(c,x+22,pos,S.windAt(g,b.x,b.altitude),C.windWidth+3);
    c.font='500 '+(small?14:16)+'px'+font;
    c.fillText(height,x+39,pos);
    if(details) {
      contrast(top);
      const u=S.windAt(g,b.x,b.altitude);
      c.font='400 '+(small?11:13)+'px'+font;
      const rows=['Innen    '+decimal(b.innerTemp-273.15)+' °C',
        'Wind    '+(u<0?'← ':'→ ')+decimal(Math.abs(u))+' m/s',
        'Vertikal    '+(b.vy>0?'+':'')+decimal(b.vy)+' m/s'];
      if(trim && g.phase==='fly') rows.push('Soll    '+Math.max(0,trim.target)+' m');
      const floor=S.recovery(g);
      if(floor) {
        const D=T.recovery,stop=y-floor.height*k;
        const color=floor.ground?D.contact:stop>horizon?D.ground:D.sky;
        c.save();contrast(stop);c.strokeStyle=color;
        c.lineWidth=D.stroke;line(c,x-D.offset-D.width,stop,x-D.offset,stop);
        c.globalAlpha=.72;c.lineWidth=D.stroke/2;
        line(c,x-D.offset-D.width,pos,x-D.offset-D.width,stop);
        c.restore();
        rows.push('Tiefpunkt mit Brenner    '+(floor.ground?'Boden':decimal(floor.height)+' m'));
      }
      if(g.phase==='scout' && g.latest) {
        const {from,to,dx,dt,u}=g.latest;
        rows.length=0;
        rows.push('Sonde    '+from+'–'+to+' m',
          'Drift    '+(dx>0?'+':'')+decimal(dx)+' m in '+decimal(dt)+' s',
          'Mittelwind    '+(u<0?'← ':u>0?'→ ':'')+decimal(Math.abs(u))+' m/s');
        const turn=S.reversal(g);
        if(turn)rows.push('Gegenwind ab Schicht '+turn.above.from+'–'+turn.above.to+' m');
      }
      const start = y - levels*step - rows.length * 17;
      const atRight = start < top;
      if (atRight) c.textAlign = 'right';
      rows.forEach((v,i)=>c.fillText(v,atRight?W-x:x,(atRight?top:start)+i*(small?15:17)));
    }
    c.restore();
  }
  function motion(c,g,W,H,V) {
    const b=g.st.balloon, [x,y]=V.toScreen(b.x,b.altitude,W,H);
    const scale=V.playerScale(g,W,H);
    c.save();c.lineWidth=C.lineWidth;c.shadowBlur=3;
    c.strokeStyle=white; c.shadowColor='#071228';
    if(Math.abs(b.vy)>C.verticalDeadband) {
      const len=C.liftScale*(.6+Math.min(1,Math.abs(b.vy)/C.verticalMax));
      arrow(c,x,y-24*scale-7-(b.vy<0?len:0),0,-Math.sign(b.vy)*len,4.5);
    }
    c.restore();
  }
  function destination(c,g,W,H,V,aim) {
    const L=g.L,b=g.st.balloon;
    if(g.marker && !g.marker.landed)return;
    const drop=S.needsMarker(g);
    const target=drop ? L.target : {x:(L.field.x0+L.field.x1)/2};
    const [x,y]=V.toScreen(target.x,target.h||0,W,H);
    const [bx,by]=V.toScreen(b.x,b.altitude,W,H);
    const small=W<T.art.compact, reach=small?C.compactLeader:C.leader;
    const low=H-Math.max(76,H*.14);
    const inset=x<C.cueMargin?C.cueMargin+C.tapColumn:C.cueMargin;
    const px=clamp(x,inset,W-C.cueMargin), py=Math.min(y-reach,low);
    const onScreen=x===px && y<=low+reach;
    if(drop && !onScreen && y<=low+reach && x>=-L.target.r*V.cam().ppm*.6 && x<=W+L.target.r*V.cam().ppm*.6)return;
    if(onScreen && Math.abs(px-bx)<V.playerScale(g,W,H)*9+14 && by>=py-7)return;
    if(onScreen && drop)return;
    const label=drop?'Marker':'Landefeld';
    c.save(); c.textAlign='center'; c.font='500 '+(small?12:14)+'px'+font;
    const light=!!L.pass || (onScreen?py-8:Math.min(H*.68,py))<V.horizon();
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
      c.fillText(drop?'Wagen':label,middle,Y-1);
    } else {
      if(Math.abs(x-bx)>54 || by<py-20)c.fillText(label,clamp(x,46,W-46),py-8);
      line(c,x,py,x,y-11);
    }
    c.restore();
  }
  function sight(c,g,W,H,V,aim) {
    const [x,y]=V.toScreen(aim.x,0,W,H);
    if(y>H-T.camera.shortFloor || x<0 || x>W)return;
    const opacity=aim.hit?1:clamp((g.st.balloon.altitude-C.sightFrom)/C.sightFade,0,1);
    if(!opacity)return;
    c.save();c.globalAlpha=opacity;c.lineWidth=1.1;c.lineCap='round';c.setLineDash([1,4]);c.shadowBlur=2;
    c.strokeStyle=white;c.shadowColor=ink;
    c.beginPath();for(const p of aim.track)c.lineTo(...V.toScreen(p.x,p.alt,W,H));c.stroke();
    c.setLineDash([]);c.lineWidth=1.6;c.strokeStyle=ink;c.shadowBlur=0;
    c.beginPath();c.ellipse(x,y,C.aimRadius,C.aimRadius*.52,0,0,Math.PI*2);
    c.fillStyle=aim.hit?amber:'#fffcde99';c.fill();c.stroke();
    c.restore();
  }
  function closeup(c,g,W,H,V,details) {
    const b=g.st.balloon,L=g.L,d=L.low,k=V.cam().ppm;
    const [x,y]=V.toScreen(b.x,b.altitude,W,H),ground=V.toScreen(b.x,0,W,H)[1];
    const small=W<600,px=small?13:Math.min(18,Math.max(14,W/85));
    const dark=y>V.horizon()+7;
    c.save();c.font='500 '+px+'px'+font;c.lineJoin='round';c.lineCap='round';
    c.textBaseline='middle';
    const txt=(label,u,v,start,light)=>{
      c.textAlign=start;
      c.strokeStyle=light?'#101e3559':'#ffefd77d';c.lineWidth=3.5;c.strokeText(label,u,v);
      c.fillStyle=light?white:ink;c.fillText(label,u,v);
    };
    const fx=V.toScreen(-d.far,0,W,H)[0],nx=V.toScreen(-d.near,0,W,H)[0];
    if(!d.duration && (nx<18 || fx>W-18)) {
      const after=fx>W-18;
      const gap=after?d.far+b.x:d.near+b.x;
      const word='Feld · '+Math.ceil(Math.abs(gap))+' m';
      txt(after?word+' →':'← '+word,after?W-20:20,ground-20,after?'right':'left',false);
    }
    if(!details){c.restore();return;}
    const u=x+Math.max(20,k*2),top=Math.max(y-k*2.35,y-55),bottom=Math.min(ground,y+k*2.1);
    const reading=(more=false)=>{
      c.lineWidth=more?3.25:1.1;
      c.strokeStyle=more?(dark?'#fff5dcad':'#111e33ad'):(dark?ink:white);
      line(c,u,top,u,bottom);
      line(c,u-5,y,u+7,y);
      for(let m=Math.max(0,Math.ceil(b.altitude-2));m<=b.altitude+2;m++){
        const row=ground-m*k;
        if(row>=top&&row<=bottom)line(c,u,row,u+3,row);
      }
    };
    reading(true);reading();
    const speed=Math.abs(b.vy)<.013?'':b.vy>0?' ↑':' ↓';
    txt(decimal(b.altitude)+' m'+speed,u+12,y,'left',!dark);
    if(d.limit){
      const band=ground-k*d.limit;
      c.setLineDash([5,6]);c.lineWidth=1;c.strokeStyle='#5e382d93';
      line(c,0,band,x-5*k,band);line(c,x+5*k,band,W,band);
      c.setLineDash([]);
      txt(d.limit+' m',W-18,band-11,'right',band<V.horizon());
    }
    if(details) {
      const n=g.st.derived;
      const lead=small?14:27,top=g.phase==='scout'?H*(W<H?.395:.35):small?112:Math.max(82,H*.20);
      const rows=['Hülle  '+decimal(b.innerTemp-273.15)+' °C','Tragkraft  '+decimal(n.liftKg)+' kg',
        'Last  '+Math.round(n.mass)+' kg','Vertikal  '+decimal(b.vy)+' m/s'];
      rows.forEach((s,i)=>txt(s,lead,top+i*px*1.52,'left',true));
    }
    c.restore();
  }
  function draw(c,g,W,H,V,aim,trim,details) {
    if(g.phase==='done')return;
    if(g.L.low)return closeup(c,g,W,H,V,details);
    if(g.replay) { motion(c,g,W,H,V); return; }
    c.save(); c.textBaseline='middle'; c.textAlign='left';
    if(!details){
      if(g.phase==='fly'){
        const b=g.st.balloon,small=W<600;
        const x=small?20:W*.041,y=H*(small?.25:.35);
        const value=Math.round(b.altitude);
        c.font='400 '+(small?13:15)+'px'+font;
        c.fillStyle='#fff';c.shadowColor='#081025';c.shadowBlur=4;
        c.fillText(value+' m',x,y);
        if(trim){
          const h=trim.target;
          if(trim.labelTarget!==h){
            trim.oldTarget=trim.labelTarget;trim.labelTarget=h;trim.labelTime=g.phaseT;
          }
          const age=g.phaseT-trim.labelTime;
          const t=motionOff?1:clamp(age/.41,0,1),u=1-(1-t)**3;
          const dir=h>trim.oldTarget?1:-1;
          const text=n=>n<=0?'Landung':'Ziel  '+Math.round(n)+' m';
          c.font='400 '+(small?12:13)+'px'+font;
          c.save();c.beginPath();c.rect(x-6,y+9,122,25);c.clip();
          if(trim.oldTarget!=null && u<1){
            c.globalAlpha=(1-u)*.85;c.fillText(text(trim.oldTarget),x,y+22-dir*22*u);
          }
          c.globalAlpha=(trim.oldTarget==null?1:u)*.92;
          c.fillText(text(h),x,y+22+(trim.oldTarget==null?0:dir*22*(1-u)));c.restore();
        }
      }
      c.restore();return;
    }
    ladder(c,g,W,H,V,trim,details);
    if(g.phase==='fly')motion(c,g,W,H,V);
    if(!g.L.lesson && !g.L.free && (!g.L.crest || S.needsMarker(g)))destination(c,g,W,H,V,aim);
    if(aim)sight(c,g,W,H,V,aim);
    c.restore();
  }
  HB.abq.hud={draw,geometry};
})(globalThis.HB);
