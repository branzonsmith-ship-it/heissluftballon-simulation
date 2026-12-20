// Drei Flüge mit genau einer frei gewählten Eingriffszeit. Der zweite Durchlauf
// im Diagramm startet mit derselben Luft, Masse und Fahrt wie das Original.
(function(HB) {
  'use strict';
  const {sim:S,tune:T,level}=HB.abq,K=T.low,DT=S.DT,frame=S.frame;
  const ticks=t=>Math.round(t/DT);
  const dec=n=>Math.abs(n).toFixed(1).replace('.',',');
  const ids=Object.keys(K.flights);
  function create(id) {
    const low=id==='hover'?K.hover:K.flights[id];
    const scene={...level.scene,offset:low.offset,trees:[],close:true};
    if(low.duration){
      const place=T.evening.places.bluff;
      Object.assign(scene,{evening:place,horizon:place.horizon,fore:{...scene.fore,dye:place.bank}});
    }
    const L={...level,low,id,label:low.label,scene,target:null,river:null,lines:[],
      field:low.duration?level.field:{x0:-low.far,x1:-low.near},timeScale:low.rate,sandbags:low.approach?1:3};
    const g=S.create(L),b=g.st.balloon;
    if(low.approach) {
      Object.assign(b,low.approach,{onGround:false,maxAltitude:low.approach.altitude});
      g.tookOff=true;
    }
    b.innerTemp=g.st.derived.equilibriumTemp+low.gap;
    g.st.params.windLayers[0].speed=S.windAt(g,b.x,b.altitude);
    HB.physics.balloon.computeDerived(g.st,0);
    const launch=low.launch??K.launch;
    g.low={tick:0,carry:0,when:null,schedule:null,coast:null,apex:0,burns:[],queue:[],
      samples:[],start:low.approach?0:ticks(launch),
      first:low.approach?0:ticks(launch+(low.action==='heat'?K.minHeatGap:0))};
    sample(g);
    return g;
  }
  function sample(g) {
    const {altitude:alt,x,vy,innerTemp}=g.st.balloon;
    const point={t:g.low.tick*DT,alt,x,vy,temp:innerTemp-273.15};
    g.low.samples.push(point);
    return point;
  }
  function start(g,seconds=null) {
    if(g.phase!=='scout')return;
    S.launch(g);g.elapsed=0;
    if(seconds!=null)setTime(g,seconds);
  }
  function setTime(g,seconds) {
    const p=g.low;
    if(g.L.low.duration) {
      if(g.phase!=='fly' || p.burns.length>=g.L.low.count-1)return false;
      const times=Array.isArray(seconds)?seconds.slice(p.burns.length):[seconds];
      if(!times.length || !times.every(Number.isFinite))return false;
      p.queue=times.slice(0,g.L.low.count-1-p.burns.length).map(ticks);
      p.schedule=Math.max(p.first,p.tick,p.queue.shift());
      return true;
    }
    if(g.phase!=='fly'||p.when!=null||!Number.isFinite(seconds))return false;
    p.schedule=Math.max(p.first,p.tick,ticks(seconds));
    return true;
  }
  function act(g) {
    if(g.L.low.duration && (!g.tookOff || g.low.tick<g.low.first))return false;
    return setTime(g,g.low.tick*DT);
  }
  function step(g) {
    const {low:p,L}=g, b=g.st.balloon, def=L.low;
    if(def.duration && !g.tookOff && p.schedule===p.tick)p.schedule++;
    if(p.schedule===p.tick) {
      p.when=p.tick;p.schedule=null;
      if(def.duration){
        p.burns.push(p.tick);
        p.first=p.tick+ticks(def.heat+K.minHeatGap);
        if(p.queue.length)p.schedule=Math.max(p.first,p.queue.shift());
      }
      if(def.action==='bag')S.dropSandbag(g);
      else g.events.push({type:def.action});
      p.atAction={alt:b.altitude,x:b.x,vy:b.vy};
    }
    const a=p.when==null?Infinity:p.tick-p.when;
    g.ctl.burner=p.tick<p.start || (def.action==='heat' && a<ticks(def.heat??K.heat));
    g.ctl.vent=def.action==='vent' && a<ticks(K.vent);
    frame(g,DT/L.timeScale);
    p.tick++;
    g.elapsed=p.tick*DT/L.timeScale;
    if(p.tick===p.start)p.coast=b.altitude;
    if(def.bank && p.clearance==null && b.x<=def.bank.x)p.clearance=b.altitude-def.bank.h;
    if(b.altitude>=b.maxAltitude)p.apex=p.tick;
    if(p.tick%K.sample===0 || g.result || a===0)sample(g);
  }
  function advance(g,dt) {
    if(g.phase!=='fly'){g.phaseT+=dt;return;}
    const p=g.low;
    p.carry+=dt*g.L.timeScale;
    while(p.carry>=DT-1e-10 && g.phase==='fly'){step(g);p.carry-=DT;}
  }
  function trace(id,seconds=null) {
    const g=create(id);
    start(g,seconds);
    while(g.phase==='fly' && g.low.tick<ticks(120)){step(g);g.events.length=0;}
    return {points:g.low.samples,duration:g.low.tick*DT,burns:g.low.burns.map(n=>n*DT),
      at:g.low.when==null?null:g.low.when*DT,result:g.result,peak:g.st.balloon.maxAltitude};
  }
  function experiment(g) {
    if(g.L.low.duration)return HB.abq.hover.experiment(g);
    const bare=trace(g.L.id);
    const review=g.phase==='done' || g.low.when!=null, live=g.phase==='fly' && !review;
    const current=g.low.when??g.low.schedule;
    const present=live?g.low.tick:0;
    const min=Math.max(g.low.first,present)*DT;
    const max=Math.max(min,bare.duration-DT);
    const at=current==null?Math.min(max,Math.max(min,(max-min)*.50+min)):current*DT;
    const original=review && current!=null?(g.result?{points:g.low.samples,result:g.result,peak:g.st.balloon.maxAltitude}:
      trace(g.L.id,current*DT)):bare;
    return {g,bare,live,review,original,min,max,at,preview:null,cache:null};
  }
  function refresh(e) {
    if(e.cache===e.at)return;
    e.cache=e.at;
    if(e.times)e.times[e.index]=e.at;
    e.preview=trace(e.g.L.id,e.times??e.at);
  }
  function move(e,t) {
    e.at=Math.max(e.min,Math.min(e.max,Math.round(t/K.step)*K.step));
    refresh(e);
  }
  function hint(g) {
    const def=g.L.low,p=g.low,b=g.st.balloon;
    if(g.phase==='scout')return def.task;
    if(g.phase==='done')return '';
    if(def.duration)return HB.abq.hover.hint(g);
    if(def.limit && b.maxAltitude>def.limit)return 'Über 5 m gestiegen.';
    if(p.clearance!=null && p.when!=null && b.x>def.bank.x-def.bank.r)
      return dec(p.clearance)+' m über dem Wall.';
    if(p.schedule!=null){
      return def.tool+' nach '+dec(p.schedule*DT)+' s';
    }
    if(p.when==null) {
      if(g.L.id==='salt')return !g.tookOff?'':p.tick*DT<7.7?def.task:'Öffne das Ventil kurz vor dem höchsten Punkt.';
      if(p.tick<p.start)return 'Die Luft in der Hülle wird wärmer.';
      if(p.tick<p.first)return 'Die Flamme ist aus. Der Korb steigt weiter.';
      return def.cue;
    }
    if(def.action==='bag')return g.L.sandbagKg+' kg leichter. Der Korb sinkt weiter.';
    if(def.action==='heat')return b.vy<0?'Der Korb sinkt zum Feld.':'Die warme Luft trägt dich weiter.';
    return b.vy>0?'Die Luft kühlt ab. Der Korb steigt noch.':'Jetzt sinkt der Korb.';
  }
  function report(g) {
    if(g.L.low.duration)return HB.abq.hover.report(g);
    const r=g.result,p=g.low,def=g.L.low;
    const short=-r.x<def.near;
    const miss=short?def.near+r.x:-r.x-def.far;
    const title=r.success?(def.approach?'Sanft abgefangen.':def.limit?'Tief über dem Salz.':'Im Feld gelandet.'):
      r.reason==='bank'?'Am Salzwall aufgesetzt.':
      def.limit && g.st.balloon.maxAltitude>def.limit?'Über 5 m gestiegen.':
      (miss<.05?'Knapp':dec(miss)+' m')+' '+(short?'zu kurz.':'zu weit.');
    let note='';
    if(!r.success) {
      if(def.action==='vent')note=short?'Du hast zu früh Luft abgelassen. Der Korb brauchte noch etwas Auftrieb.':
        p.when==null?'Die Flamme war längst aus. Die warme Luft hat dich weitergetragen.':'Nach dem Öffnen steigt der Korb noch weiter. Öffne das Ventil früher.';
      else if(def.action==='heat')note=r.reason==='bank'?'Die Luft braucht Zeit zum Aufheizen. Setz den zweiten Stoß vor dem Wall.':short?'Der Brenner braucht Vorlauf. Versuch den zweiten Stoß etwas früher.':
        'Der zweite Stoß kam zu früh. Lass die Luft etwas länger abkühlen.';
      else note=short?'Weniger Gewicht bremst den Fall. Wirf den Sack früher ab.':
        'Der leichtere Korb blieb zu lange in der Luft. Warte etwas länger.';
    } else if(def.action==='vent') {
      note='Nach dem Öffnen des Ventils stieg der Korb noch '+dec((p.apex-p.when)*DT)+' Sekunden weiter.';
    } else if(def.action==='heat') {
      note='Über dem Wall hattest du '+dec(p.clearance)+' m Luft unter dem Korb. Ohne den zweiten Heizstoß wärst du dort aufgesetzt.';
    } else {
      note='Der leichtere Korb blieb länger in der Luft. Du bist '+dec(trace(g.L.id).result.x-r.x)+' m weiter geflogen.';
    }
    return {title,note,details:dec(-r.x)+' m Strecke　·　'+dec(g.st.balloon.maxAltitude)+' m Gipfelhöhe'};
  }
  HB.abq.low={ids,create,start,act,setTime,advance,trace,experiment,refresh,move,hint,report,dec};
})(globalThis.HB);
