// Eingriff im Zeitmaßstab verschieben. Im Bild bleibt die Flugrichtung erhalten.
// Die weißen Messpunkte bleiben beim Verschieben der goldenen Spur unverändert.
(function(HB){
  'use strict';
  const low=HB.abq.low,K=HB.abq.tune.low;
  const chalk='#fffcf0',gold='#ffd483',mint='#99e7dc',navy='#08182e';
  const font=' "Helvetica Neue",Helvetica,Arial,sans-serif';
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  function line(c,x,y,u,v){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();}
  function dot(c,x,y,r,ink){
    c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  function geometry(e,W,H) {
    const d=e.g.L.low,small=W<600,short=H<475;
    const inset=small?25:Math.max(52,W*.11);
    const left=inset,right=W-inset-(small?15:14);
    const top=short?H*.23:Math.max(139,H*.27);
    const floor=short?H-125:H-Math.max(small?218:178,H*.27);
    const max=d.width;
    const maxY=d.limit?Math.max(d.graph,Math.ceil(Math.max(e.preview.peak,e.original.peak)/2)*2):d.graph;
    const x=metres=>right+metres*(right-left)/max,y=h=>floor-h*(floor-top)/maxY;
    return {x,y,left,right,top,floor,max,maxY,small,short};
  }
  function drag(e,event) {
    if(e.times)return HB.abq.hover.drag(e,event);
    const d=e.chart;if(!d)return;
    const x=event.clientX;
    let closest=e.bare.points[0];
    for(const point of e.bare.points) {
      if(Math.abs(d.x(point.x)-x)<Math.abs(d.x(closest.x)-x))closest=point;
    }
    low.move(e,closest.t);
  }
  function title(e) {
    if(e.times)return HB.abq.hover.title(e);
    const term={vent:'Ventil',heat:'Zweiter Heizstoß',bag:'Abwurf'}[e.g.L.low.action];
    return term+' nach '+low.dec(e.at)+' s';
  }
  function result(e) {
    if(e.times)return HB.abq.hover.result(e);
    const def=e.g.L.low,r=e.preview.result;
    if(r.reason==='bank')return 'Auf dem Wall';
    if(def.limit && e.preview.peak>def.limit)return 'Zu hoch · '+low.dec(e.preview.peak)+' m';
    if(r.home)return 'Im Feld · '+low.dec(-r.x)+' m';
    const short=-r.x<def.near;
    const miss=short?def.near+r.x:-r.x-def.far;
    return (miss<.05?'Knapp':low.dec(miss)+' m')+' zu '+(short?'kurz':'weit');
  }
  function draw(c,e,W,H) {
    low.refresh(e);
    if(e.times)return HB.abq.hover.draw(c,e,W,H);
    const d=e.chart=geometry(e,W,H);
    const {x,y,left,right,top,floor,max,maxY,small,short}=d;
    const g=e.g,def=g.L.low;
    c.save();c.fillStyle='rgba(6,19,40,.82)';c.fillRect(0,0,W,H);
    c.textBaseline='middle';c.lineJoin='round';c.lineCap='round';
    const label=(txt,px,py,color=chalk,align='center',size=small?12:14)=>{
      c.font='400 '+size+'px'+font;c.fillStyle=color;c.textAlign=align;c.fillText(txt,px,py);
    };
    const grid=maxY>12?5:maxY>5?2:1;
    c.lineWidth=1;
    for(let i=0;i<=maxY;i+=grid) {
      if(i && (floor-top)/maxY*grid<19 && (i/grid)%2)continue;
      c.strokeStyle=i?'#f7f3e830':'#f7f3e894';line(c,left,y(i),right,y(i));
      label(i+' m',right+7,y(i),'#cfdaed','left',small?11:13);
    }
    const a=x(-def.far),b=x(-def.near);
    const pool=c.createLinearGradient(0,floor,0,top);
    pool.addColorStop(0,'#76e3cd32');pool.addColorStop(1,'#76e3cd00');
    c.fillStyle=pool;c.fillRect(a,top,b-a,floor-top);
    c.strokeStyle=mint;c.lineWidth=4;line(c,a,floor,b,floor);
    for(const v of [a,b])line(c,v,floor,v,floor-5);
    label('Landefeld',(a+b)/2,floor+18,mint);
    label('Start',right,floor+18,chalk,'right');
    if(def.limit) {
      c.lineWidth=1.2;c.strokeStyle='#ff9986';c.setLineDash([4,4]);
      line(c,left,y(def.limit),right,y(def.limit));c.setLineDash([]);
      label('5 m',left,y(def.limit)-11,'#ffb19a','left');
      const {x:cx,r}=def.bank;
      c.fillStyle='#edb58252';c.strokeStyle='#edb582';c.beginPath();
      for(let i=0;i<=40;i++) {
        const u=cx-r+2*r*i/40;
        c.lineTo(x(u),y(HB.abq.sim.terrain(g.L,u)));
      }
      c.fill();c.stroke();
      label('Wall',x(cx),floor+18,'#ffcf99');
    }
    const drawPath=(points,color,w,dash)=>{
      c.save();c.strokeStyle=color;c.lineWidth=w;c.setLineDash(dash);c.beginPath();
      for(const q of points)c.lineTo(x(q.x),y(q.alt));
      c.stroke();c.restore();
      dot(c,x(points.at(-1).x),y(points.at(-1).alt),4,color);
    };
    drawPath(e.original.points,'#eef4ffb5',1.8,[4,5]);
    drawPath(e.preview.points,gold,2.4,[]);
    const mark=e.preview.points.find(q=>q.t>=e.at) || e.preview.points.at(-1);
    const X=x(mark.x),Y=y(mark.alt);
    c.strokeStyle='#ffd48388';c.lineWidth=1;line(c,X,floor,X,Y);
    dot(c,X,Y,11,'#ffd48336');dot(c,X,Y,6,gold);dot(c,X,Y,3,navy);
    const center=top-(short?14:24);
    const legend=(px,term,color,dash)=>{
      const w=small?15:24;
      c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=2;line(c,px,center,px+w,center);c.setLineDash([]);
      label(term,px+w+8,center,color,'left',small||short?12:14);
    };
    legend(left,e.original===e.bare?'Ohne Eingriff':e.g.phase==='fly'?'Aktueller Flug':'Dein Flug',chalk,[3,4]);
    legend(left+(small?134:175),'Entwurf',gold,[]);
    if(!small)label('Höhe über Grund',right,center,'#cbd7e8','right',short?12:14);
    c.restore();
  }
  HB.abq.curve={draw,drag,result,title};
})(globalThis.HB);
