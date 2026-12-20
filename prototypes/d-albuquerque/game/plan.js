// Provisorischer Kurs aus tatsächlich gemessenen Luftschichten. Die Prognose
// bekommt keinen Zugriff auf das Windfeld, Ziele oder die spätere Steuerung.
(function(HB) {
  'use strict';
  const T=HB.abq.tune, K=T.plan, Tr=HB.abq.trim;
  function measured(known,h) {
    const row=Math.floor(Math.max(0,h)/T.wind.band);
    if(known[row]==null)return null;
    const u=h/T.wind.band-.5;
    const a=Math.floor(u),f=u-a;
    return (known[a]??known[row])*(1-f)+(known[a+1]??known[row])*f;
  }
  function origin(g,trim,impulse) {
    return {st:structuredClone(g.st),trim:{...trim},hills:g.L.hills,time:g.phase==='scout'?0:g.phaseT,
      impulse:g.phase==='scout'?T.start.impulse:impulse,ground:!g.tookOff && g.st.balloon.onGround};
  }
  function project(start,known,scale,target,seconds) {
    const state=structuredClone(start);
    const {st,trim}=state,b=st.balloon;
    Tr.set(trim,target,state.time,!state.ground);
    const points=[];
    let elapsed=0,unknown=false,landed=false;
    const fix=()=>({x:b.x,alt:b.altitude,t:elapsed});
    while(elapsed<seconds-1e-8 && !unknown && !landed) {
      if(points.length*K.sample<=elapsed+1e-8)points.push(fix());
      const dt=Math.min(seconds-elapsed,K.control);
      const cmd=Tr.control(trim,b.altitude,b.vy,state.time,scale);
      st.controls.burner=state.impulse>0 || cmd.burner;
      st.controls.vent=state.impulse<=0 && cmd.vent;
      const n=Math.ceil(dt*scale/K.physics),step=dt*scale/n;
      for(let j=0;j<n;j++) {
        const wind=measured(known,b.altitude);
        if(wind==null){unknown=true;break;}
        st.params.windLayers[0].speed=wind;
        const floor=state.hills?HB.abq.sim.terrain(state,b.x+b.vx*step):0;
        HB.physics.balloon.step(st,step,floor);
        st.events.length=0;
        elapsed+=step/scale;
        state.time+=step/scale;
        state.impulse-=step/scale;
        if(!b.onGround)state.ground=false;
        if(b.onGround && !state.ground){landed=true;break;}
      }
    }
    const end=fix();
    points.push(end);
    return {target,seconds,state,points,end,unknown,landed};
  }

  function create(g,trim,impulse=0) {
    const start=origin(g,trim,impulse);
    return {start,pins:[],target:trim.target,seconds:K.initial,age:0};
  }
  function refresh(p,g) {
    const stamp=[p.pins.length,p.target,p.seconds,g.measurements].join('/');
    if(p.stamp===stamp)return;
    const start=p.pins.at(-1)?.state??p.start;
    p.preview=project(start,g.known,g.L.timeScale,p.target,p.seconds);
    p.drop=null;
    if(HB.abq.sim.needsMarker(g) && !p.preview.unknown && !p.preview.landed) {
      const wind={wind:(_,h)=>({u:measured(g.known,h)??0})};
      p.drop=HB.abq.sim.impact({st:p.preview.state.st,L:g.L,wind,simT:g.simT});
    }
    p.stamp=stamp;
  }
  function height(p,h) {
    const min=p.start.ground && !p.pins.length ? T.trim.approach : T.trim.land;
    const selected={target:p.target,ceiling:p.start.trim.ceiling};
    Tr.set(selected,Math.max(min,h),0,false);
    p.target=selected.target;
  }
  function adjust(p,dir) {
    const selected={target:p.target,ceiling:p.start.trim.ceiling};
    Tr.choose(selected,dir,0);
    height(p,selected.target);
  }
  function span(p,s) {p.seconds=Math.max(K.min,Math.min(K.max,Math.round(s)));}
  function pin(p,g) {
    refresh(p,g);
    if(p.preview.unknown || p.preview.landed || p.pins.length>=K.pins)return;
    p.pins.push(p.preview);
    p.seconds=K.initial;
  }
  function undo(p) {
    const last=p.pins.pop();
    if(last){p.target=last.target;p.seconds=last.seconds;p.stamp=null;}
  }
  // Im Flug bleibt nur eine Zeichnung. Es gibt keinen Zeitgeber für die Wenden.
  function trace(p) {
    return [...p.pins,p.preview].filter(s=>s.end.t>0).map(({target,points,end})=>({target,points,end}));
  }
  HB.abq.plan={measured,origin,project,create,refresh,height,adjust,span,pin,undo,trace};
})(globalThis.HB);
