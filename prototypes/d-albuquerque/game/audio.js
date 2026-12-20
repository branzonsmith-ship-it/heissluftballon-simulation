// Luft, Gas, Stoff, Metall. Die lokale Hörfassung hat eine separate Albumspur.
(function(HB) {
  'use strict';
  const cfg=HB.abq.tune, T=cfg.sound, $=id=>document.getElementById(id);
  const files={}, live={}, native={}, pending={};
  let ac, master, noise, pan, score, muted=false, focused=true, music=true;
  const settings='hb.albuquerque.sound.v1';
  try{
    const prefs=JSON.parse(localStorage.getItem(settings));
    muted=prefs?.muted===true;music=prefs?.music!==false;
  }catch{}
  function save() {
    try {localStorage.setItem(settings,JSON.stringify({muted,music}));}catch{}
  }
  let holdMusic=false;
  let firing=false, venting=false, played=false, preview=null, paused=false, cursor=0;
  function gain(out,level=0) {
    const node=ac.createGain();
    node.gain.value=level;
    node.connect(out);
    return node;
  }
  function aim(node,level,tau) {
    node.gain.setTargetAtTime(level,ac.currentTime,tau);
  }
  function volume() { if(ac)aim(master,muted||!focused?0:T.master,T.tail); }
  function filtered(freq,q,loop=false,type='bandpass',target=master) {
    const src=ac.createBufferSource(), tone=ac.createBiquadFilter(), level=gain(target);
    src.buffer=noise;src.loop=loop;
    tone.type=type;tone.frequency.value=freq;tone.Q.value=q;
    src.connect(tone).connect(level);
    return {src,level};
  }
  function bed(id,def,type,target) {
    const {src,level}=filtered(def.hz,def.q,true,type,target);
    native[id]=level;src.start(0,Math.random()*noise.duration);
  }
  function stop(take,fade=T.tail) {
    if(!take || take.stopped)return;
    const t=ac.currentTime;
    take.stopped=true;
    take.level.gain.cancelScheduledValues(t);
    aim(take.level,0,fade);
    take.src.stop(t+fade*6);
  }
  function play(slot,loop,fade,offset=0) {
    const buffer=files[slot];
    if(!ac || !buffer)return null;
    const src=ac.createBufferSource(), level=gain(master);
    src.buffer=buffer;src.loop=loop;src.connect(level);
    const start=ac.currentTime;
    src.start(start,offset%buffer.duration);
    aim(level,T.samples[slot],fade);
    return {src,level,start,offset};
  }
  function stopMusic(resume) {
    const take=live.music;
    if(take) {
      cursor=resume?take.offset+ac.currentTime-take.start:0;
      stop(take,resume?T.music.preview:T.music.exit);
      live.music=null;
    } else if(!resume)cursor=0;
  }
  function effect(slot,id,active,was,settings,click) {
    if(active && !was) {
      if(files[slot])live[slot]=play(slot,true,settings.on);
      else A.blip(click);
    }
    if(!active && was) {stop(live[slot],settings.off);live[slot]=null;}
    const amount=settings.gain+Math.random()*(settings.flutter||0);
    aim(native[id],active&&!files[slot]?amount:0,active?settings.on:settings.off);
  }
  function endPreview() {
    stop(preview,T.music.preview);
    preview=null;
    if($('audition'))$('audition').textContent='Anhören';
  }
  const A={
    get muted(){return muted;},
    get music(){return music;},
    get track(){return score?.track||'';},
    get album(){return !!globalThis.HB_PACKAGE?.album;},
    get playing(){return score?.playing??false;},
    mute(){muted=!muted;save();volume();score?.enable(music&&!muted);return muted;},
    passage(){return HB.abq.score.passage(score?.mark);},
    toggleMusic(){
      music=!music;save();score?.enable(music&&!muted);
      if(!music){stopMusic(false);played=false;}
      return music;
    },
    focus(on){focused=on;volume();score?.focus(on && !holdMusic);},
    reset(){stopMusic(false);played=false;endPreview();},
    menu(open,carry=false) {
      paused=open;holdMusic=open&&!carry;
      score?.focus(focused && !holdMusic);
      if(open) {
        stopMusic(true);
        if(ac)aim(native.air,0,T.air.swell);
      } else {
        endPreview();
        if(played)live.music=play('music',true,T.music.preview,cursor);
      }
    },
    start() {
      if(ac) { if(ac.state==='suspended')ac.resume();return; }
      const C=window.AudioContext||window.webkitAudioContext;
      if(!C)return;
      ac=new C();master=gain(ac.destination,muted||!focused?0:T.master);
      score=HB.abq.score.create(ac,master);score.enable(music&&!muted);score.focus(focused && !holdMusic);
      noise=ac.createBuffer(1,ac.sampleRate*T.buffer,ac.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      pan=ac.createStereoPanner?.();
      if(pan)pan.connect(master);
      bed('air',T.air,'bandpass',pan||master);
      bed('fire',T.fire,'lowpass');
      bed('gas',T.gas,'bandpass');
      bed('plane',T.plane,'bandpass');
    },
    sky(g) {
      if(!ac || paused)return;
      score.tick(!g.replay && g.phase==='fly',!!files.music);
      if(g.summitAt!=null && g.phrases===undefined)g.phrases=HB.abq.score.finale(score.mark);
      const amplitude=score.expression??.5;
      g.expression=(g.expression??.5)+.028*(amplitude-(g.expression??.5));
      const b=g.st.balloon,u=HB.abq.sim.windAt(g,b.x,b.altitude);
      // In gleicher Fahrt mit der Strömung wird es am Korb stiller.
      const drift=Math.min(1,(.44*Math.abs(u)+.56*Math.abs(u-b.vx))/cfg.wind.fullArrow);
      const intensity=g.phase==='fly'?g.tension||0:0;
      const M=T.air;
      aim(native.air,g.phase==='done'||(g.phase==='scout' && g.L.id==='salt')?0:M.breath*drift+M.danger*intensity,M.swell);
      pan?.pan.setTargetAtTime(Math.sign(u)*drift*M.spread,ac.currentTime,M.swell);
      if(g.phase==='done') {
        stopMusic(false);played=false;
        return;
      }
      if(!files.music || !music || played || g.L.lesson || g.phase!=='fly')return;
      if(b.altitude<cfg.trim.windChange || (!g.L.free && u<cfg.wind.calm))return;
      played=true;
      live.music=play('music',true,T.music.enter);
    },
    loops(burn,vent,plane) {
      if(!ac)return;
      effect('burner','fire',burn,firing,T.fire,'spark');
      effect('vent','gas',vent,venting,T.gas,'release');
      aim(native.plane,plane*T.plane.gain,T.plane.slew);
      firing=burn;venting=vent;
    },
    blip(kind) {
      if(!ac)return;
      const slot=kind==='sandbag'?'drop':kind==='bump'?'landing':null;
      if(slot && files[slot]) {
        stop(live[slot]);
        live[slot]=play(slot,false,T.attack);
        return;
      }
      for(const [hz,duration,peak,lag,q] of T.hits[kind]||[]) {
        const {src,level}=filtered(hz,q);
        const t=ac.currentTime+lag;
        level.gain.setValueAtTime(0,t);
        level.gain.linearRampToValueAtTime(peak,t+T.attack);
        level.gain.exponentialRampToValueAtTime(T.floor,t+duration);
        src.start(t,Math.random()*(noise.duration-duration-T.tail));
        src.stop(t+duration+T.tail);
      }
    },
    bind() {
      const status=$('sound-status'), slots=Object.keys(T.samples);
      for(const slot of slots) {
        const input=$('in-'+slot);
        input.onchange=async()=>{
          const file=input.files[0];if(!file)return;
          A.start();
          input.value='';
          const ticket=pending[slot]=Symbol();
          try {
            if(!ac)throw Error('Web Audio fehlt.');
            if(file.size>T.maxMB*1024*1024)throw Error('Maximal '+T.maxMB+' MB pro Datei.');
            const audio=await ac.decodeAudioData(await file.arrayBuffer());
            if(pending[slot]!==ticket)return;
            if(slot==='music') {endPreview();stopMusic(false);played=false;}
            files[slot]=audio;
            $('name-'+slot).textContent=file.name;
            status.textContent='Geladen für diese Sitzung.';
            $('audition').disabled=!files.music;
          } catch(err) {
            if(pending[slot]===ticket)status.textContent='Ton konnte nicht geladen werden. '+err.message;
          }
        };
      }
      $('audition').onclick=()=>{
        if(preview)return endPreview();
        A.start();
        preview=play('music',true,T.music.preview);
        $('audition').textContent='Anhalten';
      };
      $('sound-clear').onclick=()=>{
        A.reset();
        for(const slot of slots) {
          stop(live[slot]);
          delete live[slot];delete files[slot];delete pending[slot];
          $('name-'+slot).textContent='…';
        }
        $('audition').disabled=true;status.textContent='';
      };
    },
  };
  HB.abq.audio=A;
})(globalThis.HB);
