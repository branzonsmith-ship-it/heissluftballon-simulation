// Zusatzflug. Im Höhen-Zeit-Diagramm bezeichnen alle Sekunden die Zeit seit
// dem tatsächlichen Abheben. Die gemeinsame Simulation zählt ab der Zündung.
(function(HB) {
  'use strict';
  const {sim:S,tune:T,low:Low}=HB.abq,D=T.low.hover,dt=S.DT,dec=Low.dec;
  const gap=D.heat+T.low.minHeatGap;
  function switchTo(e,index){
    e.index=index;
    const now=e.live?e.g.low.tick*dt:0;
    e.min=Math.max(now,e.lead,index?e.times[0]+gap:0);
    if(!index)e.times[1]=Math.min(e.lead+D.duration,Math.max(e.min+gap,e.times[1]));
    e.max=Math.max(e.min,index?e.lead+D.duration:e.times[1]-gap);
    e.at=Math.min(e.max,Math.max(e.min,e.times[index]));
    e.cache=null;Low.refresh(e);
  }
  function experiment(g) {
    const bare=Low.trace('hover'),lead=bare.result.time-bare.result.air;
    const p=g.low,used=p.burns.length;
    const live=g.phase==='fly' && used<D.count-1;
    const known=[...p.burns,...(p.schedule==null?[]:[p.schedule,...p.queue])].map(t=>t*dt);
    const times=D.design.map((v,i)=>known[i]??v);
    const original=used?(g.result?{points:p.samples,result:g.result}:Low.trace('hover',known)):bare;
    const e={g,bare,live,lead,review:!live && g.phase!=='scout',times,original};
    switchTo(e,live?used:0);
    return e;
  }
  function hint(g){
    const p=g.low,b=g.st.balloon;
    if(!g.tookOff)return 'Die Zeit zählt ab dem Abheben.';
    if(p.schedule!=null)return 'Nächster Heizstoß bei '+dec(p.schedule*dt-g.airStart)+' s';
    if(p.burns.length===2)return 'Kein Heizstoß mehr. Die warme Luft wirkt nach.';
    if(b.vy<-.01)return 'Der Korb sinkt. Die Luft kühlt ab.';
    if(b.vy>.015)return 'Der Korb steigt. Bleib unter 3 m.';
    return 'Der Korb schwebt.';
  }
  function report(g){
    const r=g.result,high=r.reason==='ceiling';
    const note=r.success?'Die warme Luft hat dich eine ganze Minute getragen.':
      high?'Die Heizstöße haben sich zu früh addiert. Lass die Luft dazwischen länger abkühlen.':
      r.pulses<D.count?'Auch nach der Zündung sinkt der Korb noch. Gib ihm früher Wärme.':
      'Für die letzte Strecke fehlte Auftrieb. Verändere im Diagramm den Abstand der Heizstöße.';
    return {title:r.success?'Eine Minute über dem Salz.':high?'Die 3-m-Linie berührt.':
      'Nach '+dec(r.air)+' s aufgesetzt.',note,
      details:dec(r.air)+' s in der Luft  ·  '+dec(g.st.balloon.maxAltitude)+' m Gipfelhöhe  ·  '+
        r.pulses+(r.pulses===1?' Heizstoß':' Heizstöße')};
  }
  function result(e) {
    const r=e.preview.result;
    if(r.reason==='ceiling')return 'Zu hoch · '+dec(r.air)+' s';
    if(r.success)return '60 s · '+dec(e.preview.peak)+' m';
    return dec(r.air)+' s in der Luft';
  }
  function title(e) {return (e.index+2)+'. Heizstoß bei '+dec(e.at-e.lead)+' s';}
  function draw(c,e,W,H) {
    const small=W<600,short=H<475;
    const left=small?25:Math.max(52,W*.11),right=W-left-10;
    const top=short?H*.23:Math.max(139,H*.27),floor=short?H-125:H-Math.max(small?218:178,H*.27);
    const x=t=>left+Math.max(0,t-e.lead)/D.duration*(right-left);
    const y=h=>floor-h/D.graph*(floor-top);
    e.chart={x,y,left,right,top,floor};
    c.save();c.fillStyle='rgba(6,19,40,.87)';c.fillRect(0,0,W,H);
    c.textAlign='center';c.textBaseline='middle';
    c.font='400 '+(small||short?12:14)+'px "Helvetica Neue",Helvetica,Arial,sans-serif';
    const line=(x,y,u,v)=>{c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();};
    const label=(s,x,y,ink)=>{c.fillStyle=ink;c.fillText(s,x,y);};
    const white='#e3edff',gold='#ffd483';
    c.lineWidth=1;
    for(let i=0;i<=D.graph;i++){
      c.strokeStyle=i===D.limit?'#ff8b67':'#e3edf84c';
      line(left,y(i),right,y(i));
      label(i+' m',right+18,y(i),i===D.limit?'#ffad89':white);
    }
    for(let t=0;t<=60;t+=10) {
      const px=x(t+e.lead);
      label(t+' s',px,floor+18,t===60?'#99e7dc':white);
      c.strokeStyle=t===60?'#99e7dc':'#e3edf83d';line(px,top,px,floor);
    }
    for(const [trace,ink,dash] of [[e.original,white,[4,5]],[e.preview,gold,[]]]){
      c.lineWidth=2;c.strokeStyle=ink;c.setLineDash(dash);c.beginPath();
      for(const q of trace.points)c.lineTo(x(q.t),y(q.alt));
      c.stroke();
    }
    c.setLineDash([]);
    for(const [i,t] of e.times.entries()){
      const px=x(t),on=i===e.index;
      c.strokeStyle=on?gold:'#fce7be69';c.lineWidth=on?1.6:1;
      line(px,y(3),px,floor);label(String(i+2),px,y(3.5),on?gold:white);
      const q=e.preview.points.find(q=>q.t>=t-dt);
      if(q){c.beginPath();c.arc(px,y(q.alt),on?5:3,0,Math.PI*2);c.fillStyle=gold;c.fill();}
    }
    const at=top-(short?14:23);
    c.textAlign='left';label(e.original===e.bare?'– –   Nur Start':'– –   Dein Flug',left,at,white);
    label('――   Entwurf',left+(small?105:145),at,gold);
    c.restore();
  }
  function drag(e,event) {
    const {left,right}=e.chart;
    const t=e.lead+(event.clientX-left)*D.duration/(right-left);
    if(event.type==='pointerdown' && (!e.live || !e.g.low.burns.length))
      switchTo(e,Math.abs(t-e.times[0])<Math.abs(t-e.times[1])?0:1);
    Low.move(e,t);
  }
  HB.abq.hover={experiment,switchTo,draw,drag,result,title,hint,report};
})(globalThis.HB);
