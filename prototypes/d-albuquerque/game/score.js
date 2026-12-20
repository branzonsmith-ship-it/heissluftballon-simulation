// Eigenes kleines Instrument für die Fahrt. Keine Audiodateien, keine Netzabrufe.
// In jedem Takt bleibt Platz für Gas, Stoff und das Aufsetzen des Korbs.
(function(HB) {
  'use strict';
  const T=HB.abq.tune;
  const pieces={
    salt:{beat:1.04,key:0,turns:[0,1,3,2],line:[[1,2],[4.5,3],[6,1]]},
    skim:{beat:.88,key:0,turns:[1,3,2,0],line:[[.5,2],[3,4],[5,3],[7,1]]},
    rescue:{beat:1,key:-2,turns:[3,0],line:[[1,4],[3.5,2],[5,2],[6.5,1]]},
    albuquerque:{beat:.99,key:0,turns:[0,1,3,2,0,4,1,5],line:[[1,3],[3.5,1],[5,2],[6,4]]},
    coast:{beat:.8,key:5,turns:[4,3,2,1,0,5,3,2],line:[[.5,1],[1.5,3],[3,2],[4.5,1],[5.5,4],[7,3]]},
    cappadocia:{beat:1.13,key:-2,turns:[3,1,0,5,4,3,2,0],line:[[.25,2],[2,4],[3.5,3],[6,1]]},
    evening:{beat:1.02,key:0,turns:[0,4,1,3,2,5,0,4,3,1,5,2,4,1,3,0],
      line:[[.5,1],[2,3],[3.5,2],[5,4],[6,3],[7.5,1]]},
  };
  // Lage des Basses, zwei Mittelstimmen, zwei offene Oberstimmen.
  const harmony=[
    [38,57,62,64,69],[31,55,59,62,69],[33,52,59,64,69],
    [35,54,57,62,66],[42,52,57,61,69],[40,55,59,62,66],
  ];
  const hz=n=>440*Math.pow(2,(n-69)/12);
  const tiny=.00002;
  function create(ac,master) {
    const level=ac.createGain();
    level.gain.value=0;level.connect(master);
    const wave=partials=>ac.createPeriodicWave(new Float32Array(partials.length),Float32Array.from(partials));
    const felt=wave([0,1,.34,.15,.057,.024,.016,.006,.003]);
    const air=wave([0,1,.143,.044,.023,.006]);
    const wood=wave([0,1,.45,.28,.071,.04,.008]);
    let active=null,index=0,start=0,notes=[],position=0,playing=false,off=false,gate=false;
    const toSide=(node,pan,out)=>{
      if(!ac.createStereoPanner){node.connect(out);return;}
      const p=ac.createStereoPanner();p.pan.value=pan;node.connect(p);p.connect(out);
    };
    // Zwei unterschiedlich lange, gedämpfte Nachklänge. Ein leiser Rest
    // der angeschlagenen Saite wandert auf die gegenüberliegende Seite.
    const send=ac.createGain();send.gain.value=.29;
    for(const [seconds,pan] of [[.391,-.65],[.617,.65]]){
      const echo=ac.createDelay(1),low=ac.createBiquadFilter(),feedback=ac.createGain();
      echo.delayTime.value=seconds;low.type='lowpass';low.frequency.value=1470;
      feedback.gain.value=.32;
      send.connect(echo).connect(low);low.connect(feedback).connect(echo);
      toSide(low,pan,level);
    }
    function tone(pitch,when,length,volume,pan,bow=false) {
      const env=ac.createGain();
      const t=Math.max(ac.currentTime+.006,when);
      const attack=bow?Math.min(length*.37,1.58):.013;
      env.gain.setValueAtTime(tiny,t);
      env.gain.linearRampToValueAtTime(volume,t+attack);
      env.gain.exponentialRampToValueAtTime(volume*(bow?.57:.25),t+length*.56);
      env.gain.exponentialRampToValueAtTime(tiny,t+length);
      toSide(env,pan,level);env.connect(send);
      const pair=bow?[[-3.8,1,air],[3.8,.66,air]]:[[0,1,pitch<49?wood:felt],[3.4,.08,air]];
      for(const [cents,gain,wave] of pair){
        const src=ac.createOscillator(),amp=ac.createGain();
        src.setPeriodicWave(wave);
        src.frequency.value=hz(pitch)*(bow||cents===0?1:2);
        src.detune.value=cents;amp.gain.value=gain;
        src.connect(amp).connect(env);src.start(t);src.stop(t+length+.02);
        notes.push({src,end:t+length});
      }
    }
    function hush() {
      if(!playing)return;
      const now=ac.currentTime;
      level.gain.cancelScheduledValues(now);
      level.gain.setTargetAtTime(0,now,.095);
      for(const note of notes)if(note.end>now+.54)note.src.stop(now+.54);
      notes=[];playing=false;
    }
    function open(){
      if(playing)return;
      level.gain.cancelScheduledValues(ac.currentTime);
      // Nach sehr kurzem Öffnen des Menüs nicht die alte Note neu einblenden.
      level.gain.setTargetAtTime(0,ac.currentTime,.075);
      level.gain.setTargetAtTime(.88,ac.currentTime+.3,.56);
      playing=true;
    }
    function phrase(piece,g){
      const bar=piece.turns[index%piece.turns.length],chord=harmony[bar],step=piece.beat;
      const solo=!!g.L.low,evening=g.L.free;
      const air=g.st.balloon.altitude;
      const openSky=evening || air>=T.trim.windChange || g.returning;
      const time=position;
      const add=(beat,n,duration,vol,pan,swell=false,octave=0)=>queue.push({t:time+beat*step,pitch:chord[n]+piece.key+octave*12,length:duration*step,vol,pan,swell});
      add(0,0,9.5,solo?.021:.03,-.1,true);
      add(.22,1,7,.017,.32,true);
      if(openSky && index%2===0)add(.43,3,8.85,.012,-.29,true);
      const lift=evening?Math.min(1,g.distance/1100):openSky?.86:.33;
      for(let j=0;j<piece.line.length;j++){
        if(j%2 && lift<.5)continue;
        if(index%3===2 && j===0)continue;
        const [beat,v]=piece.line[j];
        const high=piece===pieces.coast || j===1 || (j===3 && index%2===0);
        add(beat,v,3.8,.042*(.68+lift*.48),j%2?.28:-.36,false,high?1:0);
      }
      if(evening && (index%4===1 || index%4===2)){
        add(2.92,2,6,.012*lift,.43,true);
        add(6.75,4,4,.013*lift,-.4);
      }
      queue.sort((a,b)=>a.t-b.t);
      position+=step*8;index++;
    }
    let queue=[];
    function tick(g,override) {
      if(gate || off || override || g.L.lesson || g.phase!=='fly' || !g.tookOff || g.replay){
        hush();return;
      }
      const piece=pieces[g.L.free?'evening':g.L.id]||pieces.albuquerque;
      const t=ac.currentTime;
      if(active!==piece || !playing) {
        active=piece;queue=[];start=t+.38;position=0;open();
      }
      const elapsed=t-start;
      if(position<=elapsed+.28)phrase(piece,g);
      if(queue[0]?.t<=elapsed+.28)notes=notes.filter(x=>x.end>t);
      while(queue.length && queue[0].t<=elapsed+.28){
        const q=queue.shift();
        if(q.t>elapsed-.25)tone(q.pitch,start+q.t,q.length,q.vol,q.pan,q.swell);
      }
    }
    function reset(){hush();active=null;index=0;queue=[];}
    return {tick,reset,focus(on){gate=!on;if(gate)hush();},enable(on){off=!on;if(off)hush();}};
  }
  HB.abq.score={create};
})(globalThis.HB);
