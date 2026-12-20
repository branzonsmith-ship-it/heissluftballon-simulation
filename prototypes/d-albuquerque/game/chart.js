// Vertikalschnitt mit frei wählbarem Maßstab. Im Flug geht dieselbe Route
// wieder durch die Weltprojektion, einschließlich der Kamera beim Rückblick.
(function(HB) {
  'use strict';
  const T=HB.abq.tune,K=T.plan,P=HB.abq.plan;
  const still=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const PI2=Math.PI*2;
  function geometry(p,g,W,H) {
    const b=g.st.balloon,L=g.L;
    let lo=L.free?b.x-K.freeWidth:L.leg?-K.margin:K.left;
    let hi=L.free?b.x+K.freeWidth:L.leg?Math.max(L.field.x1+2*K.margin,K.width):K.right;
    const include=x=>{lo=Math.min(lo,x-K.margin);hi=Math.max(hi,x+K.margin);};
    include(b.x);
    if(g.plan)for(const s of g.plan)for(const q of s.points)include(q.x);
    for(const segment of [...p.pins,p.preview])for(const q of segment.points)include(q.x);
    const small=W<600,short=H<440;
    const left=small?38:Math.max(58,W*.064),right=W-left*.66;
    const top=short?46:small?99:Math.max(78,H*.128);
    const floor=H-(short?108:small?165:Math.max(148,H*.212));
    const k=(floor-top)/Math.max(T.wind.band*(L.probeBands??T.wind.bands),b.altitude);
    const axis=floor+(short?40:64);
    const scale=(right-left)/(hi-lo);
    const x=v=>left+(v-lo)*scale,y=z=>floor-z*k;
    return {x,y,left,right,top,floor,k,axis,small,short,lo,hi};
  }
  function drag(p,e,initial) {
    const d=p.chart;
    if(!d)return;
    if(initial)p.dragTime=e.clientY>d.floor+(d.axis-d.floor)*.48;
    if(p.dragTime)P.span(p,K.min+(K.max-K.min)*(e.clientX-d.left)/(d.right-d.left));
    else P.height(p,Math.round((d.floor-e.clientY)/d.k/T.trim.snap)*T.trim.snap);
  }
  function line(c,x,y,u,v) {c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();}
  function dot(c,x,y,r,fill=false) {c.beginPath();c.arc(x,y,r,0,PI2);if(fill)c.fill();else c.stroke();}
  function path(c,points,project) {
    c.beginPath();for(const q of points)c.lineTo(...project(q.x,q.alt));c.stroke();
  }
  function drawOnRoute(c,g,W,H,V) {
    if(!g.plan)return;
    const screen=(x,h)=>V.toScreen(x,h,W,H);
    c.save();
    c.shadowColor=K.ink;c.shadowBlur=3;
    c.lineWidth=K.line*.79;c.strokeStyle=K.gold;c.fillStyle=K.gold;
    c.globalAlpha=K.alpha;
    for(const [i,seg] of g.plan.entries()) {
      c.setLineDash(K.dash);path(c,seg.points,screen);c.setLineDash([]);
      const [x,y]=screen(seg.end.x,seg.end.alt);
      dot(c,x,y,K.point);
      const next=g.plan[i+1];
      if(next && !g.replay && g.phase==='fly' && y>65 && y<H-80 && x>66 && x<W-65){
        c.font='500 12px Helvetica,Arial,sans-serif';c.textAlign='center';
        c.fillText(next.target<=0?'0 m':next.target+' m',x,y+20);
      }
    }
    c.restore();
  }
  function draw(c,p,g,W,H) {
    P.refresh(p,g);
    const d=p.chart=geometry(p,g,W,H);
    const {x,y,left,right,top,floor,k,axis,small,short}=d;
    const project=(u,h)=>[x(u),y(h)];
    const {gold,chalk,field}=K, L=g.L,b=g.st.balloon,s=p.preview;
    const label=(str,a,b,ink=chalk,size=13,align='left',opacity=1)=>{
      c.globalAlpha=opacity;c.fillStyle=ink;c.textAlign=align;
      c.font='400 '+size+'px "Helvetica Neue",Helvetica,Arial,sans-serif';
      c.fillText(str,a,b);c.globalAlpha=1;
    };
    c.save();
    c.globalAlpha=K.overlay;c.fillStyle=K.ink;c.fillRect(0,0,W,H);c.globalAlpha=1;
    c.lineWidth=1;c.lineCap='round';c.lineJoin='round';c.textBaseline='middle';
    const title=short?20:small?28:top*.44;
    const part=p.pins.length+1;
    const alt=p.target<=0?'Landung':p.target+' m';
    const observation=Object.keys(g.known).length*T.wind.band;
    const note=s.unknown?'Sonde bis '+observation+' m':s.landed?'Bodenkontakt':g.phase==='fly'?'Flug pausiert':'Windsonde';
    label('Windkarte',left,title,chalk,small?17:short?17:23);
    label(note,right,title,field,small?12:14,'right');
    label('Abschnitt '+part+'    /    '+alt+'    ·    '+Math.round(s.landed?s.end.t:p.seconds)+' s',
      W*.5,small?title+34:title,gold,small?15:16,'center');

    // Das Gitter liegt auf echten Höhen. Fehlende Messungen bleiben leer.
    c.strokeStyle=chalk;
    const dz=floor-top<250?100:50;
    for(let z=0;z<=(L.probeBands??T.wind.bands)*T.wind.band;z+=dz) {
      const row=y(z);
      c.globalAlpha=z?.15:.55;line(c,left,row,right,row);
      label(z+(z===0 && !small?' m':''),left-9,row,chalk,small?10:12,'right',.82);
    }
    c.save();c.beginPath();c.rect(left,top-5,right-left,floor-top+10);c.clip();
    for(const [index,u] of Object.entries(g.known)) {
      const i=+index;
      const row=y((i+.5)*T.wind.band);
      const gap=Math.min(K.spacing,(right-left)/3.2);
      const offset=gap*i*T.survey.stagger+(still?0:p.age*u*g.L.timeScale*K.speed);
      const dx=Math.abs(u)<T.wind.calm?0:Math.sign(u)*Math.min(gap*.38,6+Math.abs(u)*K.arrow);
      c.globalAlpha=K.fade;c.strokeStyle=field;c.fillStyle=field;
      for(let a=left+(offset%gap)-gap;a<right+gap;a+=gap) {
        if(!dx){dot(c,a,row,1.35,true);continue;}
        const end=a+dx,h=Math.sign(dx)*K.head;
        line(c,a,row,end,row);line(c,end-h,row-K.head*.74,end,row);line(c,end-h,row+K.head*.74,end,row);
      }
    }
    if(L.hills){
      c.fillStyle='#849ab0';c.globalAlpha=.53;
      for(const q of L.hills){
        c.beginPath();c.moveTo(x(q.x-q.r),floor);
        for(let i=0;i<=150;i++){
          const u=q.x-q.r+q.r*i/75;
          c.lineTo(x(u),y(HB.abq.sim.terrain(L,u)));
        }
        c.lineTo(x(q.x+q.r),floor);c.fill();
      }
      c.globalAlpha=1;
    }
    c.strokeStyle=gold;c.globalAlpha=.52;c.setLineDash(K.dash);
    if(g.plane && g.plane.gap==null) {
      const row=y(g.plane.alt);
      line(c,left,row,right,row);
      label('← Flugzeug · '+g.plane.alt+' m',right,row-10,gold,12,'right');
    }
    line(c,left,y(Math.max(p.target,0)),right,y(Math.max(p.target,0)));
    if(g.plan) {
      c.strokeStyle=gold;c.globalAlpha=K.alpha;
      for(const seg of g.plan)path(c,seg.points,project);
    } else if(g.previous?.track.length) {
      c.strokeStyle=chalk;c.globalAlpha=.38;path(c,g.previous.track,project);
    }
    c.setLineDash([]);c.globalAlpha=1;
    if(g.track.length){c.strokeStyle=chalk;c.lineWidth=1.5;path(c,g.track,project);}
    c.restore();

    if(!L.free) {
      const {x0,x1}=L.field;
      const mid=x((x0+x1)/2);
      c.lineWidth=3;c.strokeStyle=field;line(c,x(x0),floor,x(x1),floor);
      label(L.crest?'Pass':L.pass?'Feld':'Wagen',mid,floor+15,field,12,'center');
      if(L.target){
        const X=x(L.target.x);
        c.strokeStyle=gold;c.lineWidth=1.75;
        const r=Math.max(5,x(L.target.x+L.target.r)-X);
        line(c,X-r,floor-4,X+r,floor+4);line(c,X-r,floor+4,X+r,floor-4);
        label('Marker',X,floor+15,gold,12,'center');
      }
    }
    c.shadowColor=K.ink;c.shadowBlur=4;c.lineWidth=K.line;
    for(const seg of [...p.pins,s]) {
      c.strokeStyle=seg===s?gold:chalk;
      path(c,seg.points,project);
      const [a,z]=project(seg.end.x,seg.end.alt);
      c.fillStyle=K.ink;dot(c,a,z,K.point,true);dot(c,a,z,K.point);
      if(!still && seg===s && seg.points.length>2) {
        const sample=seg.points[Math.floor((p.age/K.glint%1)*seg.points.length)];
        c.fillStyle=chalk;dot(c,x(sample.x),y(sample.alt),K.point*.75,true);
      }
    }
    c.fillStyle=chalk;dot(c,x(b.x),y(b.altitude),K.point+1,true);
    if(p.drop) {
      c.lineWidth=1;c.strokeStyle=gold;c.setLineDash([2,4]);path(c,p.drop.track,project);
      c.setLineDash([]);dot(c,x(p.drop.x),floor,3);
    }
    c.shadowBlur=0;
    const handle=left+(p.seconds-K.min)/(K.max-K.min)*(right-left);
    c.globalAlpha=.51;c.strokeStyle=chalk;c.lineWidth=1;
    line(c,left,axis,right,axis);
    c.strokeStyle=gold;c.fillStyle=gold;c.globalAlpha=1;
    line(c,left,axis,handle,axis);dot(c,handle,axis,5,true);
    if(!short) {
      label('↕   Höhe wählen',left,axis+22,chalk,small?12:13);
      label('←   Spielzeit   →',right,axis+22,chalk,small?12:13,'right');
    }
    c.restore();
  }
  HB.abq.chart={draw,drag,drawOnRoute};
})(globalThis.HB);
