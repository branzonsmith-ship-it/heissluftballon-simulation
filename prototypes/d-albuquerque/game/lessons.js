// Drei kurze Versuche, jeweils mit einem einzigen Eingriff. Auch der Vorlauf ist simuliert.
(function(HB) {
  'use strict';
  const {sim:S,trim:R,tune:T}=HB.abq, K=T.lessons;
  const order=['heat','wind','weight','box'];
  const decimal=n=>n.toFixed(2).replace('.',',');
  const key='hb.abq.lesson';
  function remember(id) {
    try { localStorage.setItem(key,id); } catch { /* Auch offline ohne Speicher spielbar. */ }
  }
  function entry() {
    const route=new URL(location.href).searchParams.get('flug');
    if(order.includes(route))return route;
    try {
      const prior=localStorage.getItem(key);
      if(order.includes(prior))return prior;
    } catch { /* Erste Station */ }
    return order[0];
  }
  function advance(run,dt) {
    const {g,trim}=run, b=g.st.balloon;
    if(g.phase==='fly') {
      const direct=g.phaseT<T.start.impulse;
      const correction=R.control(trim,b.altitude,b.vy,g.phaseT,g.L.timeScale);
      g.ctl.burner=direct || (g.L.lesson!=='heat' && correction.burner);
      g.ctl.vent=!direct && g.L.lesson!=='heat' && correction.vent;
      g.trimming=!direct && g.phaseT>=trim.pulseUntil;
    }
    S.frame(g,dt);
  }
  function prepare(id,level) {
    const g=S.create({...level,lesson:id,lines:[]},K.seed);
    const run={g,trim:R.create()};
    if(id==='heat')return run;
    S.launch(g);
    const duration=id==='wind'?K.windLead:K.dropLead;
    for(let i=0;i<Math.round(duration*K.hz);i++) {
      advance(run,1/K.hz);
      g.events.length=0;
    }
    if(id==='weight')R.choose(run.trim,-1,g.phaseT);
    return run;
  }
  function create(id,level) {
    const run=prepare(id,level);
    return {id,run,g:run.g,reference:id==='weight'?prepare(id,level):null,
      acted:false,finished:false,success:false,time:0};
  }
  function act(p) {
    if(p.finished || p.acted)return;
    const g=p.g;
    if(p.id==='heat')S.launch(g);
    if(p.id==='wind')R.choose(p.run.trim,1,g.phaseT);
    if(p.id==='weight' && !S.dropSandbag(g))return;
    p.acted=true;
  }
  function frame(p,dt) {
    if(p.finished)return;
    const {g,id,reference}=p, b=g.st.balloon;
    p.time+=dt;
    advance(p.run,dt);
    if(reference && !reference.g.result) {
      advance(reference,dt);
      reference.g.events.length=0;
    }
    if(id==='heat')p.success=b.altitude>=K.height && !g.ctl.burner && b.vy>0;
    if(id==='wind')p.success=p.acted && b.vx>K.returnSpeed && S.windAt(g,b.x,b.altitude)>0;
    if(id==='weight' && g.lastTouch!=null && reference.g.lastTouch!=null)
      p.success=p.acted && g.lastTouch<reference.g.lastTouch;
    p.finished=p.success || !!g.result || (id==='weight' && g.lastTouch!=null);
    if(p.finished) {
      if(p.success)remember(next(p));
      g.ctl.burner=g.ctl.vent=false;
    }
  }
  function next(p) {return p.success?order[order.indexOf(p.id)+1]:p.id;}
  function prompt(p) {
    const {g,id,reference}=p, b=g.st.balloon;
    if(p.finished && !p.success)return id==='weight'?'Der Korb war schon am Boden.':'Der Wind hat dich davongetragen.';
    if(id==='heat') {
      if(!p.acted)return 'Mit einem Heizstoß zur Linie.';
      if(p.success)return 'Die Flamme ist aus. Der Ballon steigt weiter.';
      return g.ctl.burner?'Die Luft in der Hülle wird wärmer.':'Jetzt wirkt die Wärme.';
    }
    if(id==='wind') {
      if(p.success)return 'Höher gestiegen. Richtung gewechselt.';
      if(!p.acted)return 'Finde den Wind nach rechts.';
      return S.windAt(g,b.x,b.altitude)>0?'Der Wind dreht zuerst.':'Der Korb fährt noch nach links.';
    }
    if(p.success)return 'Ohne Sackabwurf  '+decimal(reference.g.lastTouch)+' m/s    ·    Mit Abwurf  '+decimal(g.lastTouch)+' m/s';
    return p.acted?'−'+g.L.sandbagKg+' kg. Die Gewichtskraft sinkt sofort.':'Bremse den Fall mit einem Sandsack.';
  }
  function button(p) {
    if(p.finished)return p.success?(next(p)==='box'?'Rundflug':'Weiter'):'Nochmal';
    if(p.id==='weight')return p.acted?'Sack abgeworfen':'Sack abwerfen';
    return p.acted?'':'Brenner';
  }
  function draw(c,p,W,H,V) {
    const g=p.g,b=g.st.balloon, [x,y]=V.toScreen(b.x,b.altitude,W,H);
    c.save(); c.font='500 14px "Helvetica Neue",Helvetica,Arial,sans-serif';
    c.textAlign='center'; c.fillStyle=c.strokeStyle='#fffcf0'; c.shadowColor='#18223e'; c.shadowBlur=3;
    if(p.id==='heat') {
      const [,top]=V.toScreen(0,K.height,W,H);
      c.lineWidth=1.3; c.setLineDash([6,4]); c.beginPath();
      c.moveTo(x-W*.23,top);c.lineTo(x-W*.06,top);
      c.moveTo(x+W*.06,top);c.lineTo(x+W*.23,top);c.stroke();
      c.fillText(Math.round(b.innerTemp-273.15)+' °C',x,y-V.playerScale(g,W,H)*24-15);
    }
    if(p.id==='wind')HB.abq.hud.draw(c,g,W,H,V,null,p.run.trim,false);
    if(p.id==='weight' && !p.finished) {
      const reference=p.reference.g.st.balloon;
      const [,yy]=V.toScreen(reference.x,reference.altitude,W,H);
      const bright=y>V.horizon();
      c.fillStyle=c.strokeStyle=bright?'#19202d':'#fffef5';
      c.shadowColor=bright?'#fffef5':'#202436';
      c.fillText(decimal(Math.abs(b.vy))+' m/s',x-82,y-13);
      if(p.acted) {
        c.setLineDash([3,3]); c.beginPath();c.moveTo(x-25,yy);c.lineTo(x+50,yy);c.stroke();
      }
    }
    c.restore();
  }
  HB.abq.lessons={entry,order,create,act,frame,next,prompt,button,draw,remember};
})(globalThis.HB);
