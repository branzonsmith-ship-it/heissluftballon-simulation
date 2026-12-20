// Aufzeichnung einer Fahrt. Das Archiv enthält ausschließlich Messpunkte und Ereignisse.
// Beim Abspielen läuft kein Physikschritt, auch nicht beim Sprung zur nächsten Beobachtung.
(function (HB) {
  'use strict';
  const T=HB.abq.tune, K=T.replay, S=HB.abq.sim;
  function create() {
    return { frames:[], marks:[], step:1/K.hz, next:0, direction:0, cut:false, finished:false };
  }

  function record(tape,g) {
    if(g.phase==='scout' || tape.finished)return;
    const t=g.elapsed??g.simT/g.L.timeScale, b=g.st.balloon;
    const u=S.windAt(g,b.x,b.altitude);
    const dir=Math.abs(u)>T.wind.calm ? Math.sign(u) : 0;
    const change=dir && tape.direction && dir!==tape.direction;
    if(dir)tape.direction=dir;
    const off=!tape.cut && !g.ctl.burner && b.vy>T.instruments.coast;
    const event=g.events.find(e=>['marker','turn','sandbag','touchdown','heat','vent','summit'].includes(e.type))
      ||g.events.find(e=>e.type==='launch');
    const label=event?.type==='launch' && g.L.low?.approach?'approach':
      event?.type || (change?'wind':off?'coast':null);
    if(off)tape.cut=true;
    if(label)tape.marks.push({t,label});
    tape.finished=g.phase==='done';
    if(t<tape.next && !label && !tape.finished && !g.events.length)return;
    // Bei einer ungewöhnlich langen Fahrt die Abtastrate halbieren und die Wendepunkte erhalten.
    if(tape.frames.length>=K.limit) {
      tape.frames=tape.frames.filter((p,i)=>p.label || i%2===0);
      tape.step*=2;
    }
    tape.next=t+tape.step;
    tape.frames.push({
      t,label,simT:g.simT,phaseT:g.simT/g.L.timeScale,phase:'fly',replay:true,trackLength:g.track.length,summitAt:g.summitAt,
      phrases:g.phrases,expression:g.expression,
      st:{balloon:{...b},derived:{outsideTemp:g.st.derived.outsideTemp}},
      swing:{...g.swing},ctl:{...g.ctl},trimming:g.trimming,sandbags:g.sandbags,returning:g.returning,returnAt:g.returnAt,
      marker:g.marker && {...g.marker},drops:g.drops.map(d=>({...d})),
      plane:g.plane && {...g.plane},tension:g.tension,
    });
  }

  function play(tape) {
    return {tape,at:0,paused:false,end:tape.frames.at(-1).t,rate:K.rate};
  }
  function skip(player,dir) {
    const {at,tape}=player;
    const found=dir>0 ? tape.marks.find(m=>m.t>at+K.gap) : tape.marks.findLast(m=>m.t<at-K.gap);
    player.at=found?.t ?? (dir>0?player.end:0);
  }
  function sample(player,g) {
    const {tape,at}=player;
    const a=tape.frames;
    let lo=0, hi=a.length;
    while(lo+1<hi) {
      const mid=(lo+hi)>>1;
      if(a[mid].t<=at)lo=mid;
      else hi=mid;
    }
    const p=a[lo];
    return {...p,L:g.L,wind:g.wind,plan:g.plan,track:g.track.slice(0,p.trackLength)};
  }
  function note(player,frame) {
    const mark=player.tape.marks.findLast(m=>m.t<=player.at);
    const label=mark && player.at-mark.t<K.note ? mark.label : '';
    const b=frame.st.balloon;
    const observations={
      summit:'Die letzte Kuppe liegt hinter dir.',
      launch:'Der Brenner erwärmt die Luft.',
      approach:'Der Korb sinkt schon beim Anflug.',
      heat:'Ein zweiter Heizstoß.',
      vent:'Heiße Luft strömt aus der Hülle.',
      coast:'Der Ballon steigt nach dem Heizstoß weiter.',
      marker:'Der Wind trägt den Marker mit.',
      wind:'Der Wind hat die Richtung gewechselt.',
      turn:'Jetzt fährt auch der Korb zurück.',
      sandbag:'−'+frame.L.sandbagKg+' kg    ·    Die Gewichtskraft sinkt sofort.',
      touchdown:'Bodenkontakt.',
    };
    return observations[label] || Math.round(b.altitude)+' m   ·   '+Math.round(b.innerTemp-273.15)+' °C';
  }
  HB.abq.replay={create,record,play,skip,sample,note};
})(globalThis.HB);
