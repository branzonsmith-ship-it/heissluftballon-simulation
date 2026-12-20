// Brian Eno · Another Green World. Das Paket der privaten Hörfassung
// enthält die Aufnahmen. Ohne Paket bleibt allein das Geräusch der Fahrt.
(function(HB){
  'use strict';
  function cue(g) {
    const {L,phase,st:{balloon:b}}=g;
    if(g.replay || L.lesson)return;
    if(L.low)return g.tookOff?7:null;
    if(L.pass){
      if(g.summitAt!=null)return 5;
      if(L.id==='tuebingen')return g.tookOff?11:null;
      if(L.id==='bhutan')return g.tookOff?14:13;
      return g.tookOff?12:13;
    }
    if(L.free)return g.tookOff?({coast:11,cappadocia:14,albuquerque:7})[L.id]:null;
    if(L.id==='coast'){
      if(g.result?.success)return 10;
      if(b.x>925)return 11;
      if(b.x>430)return 2;
      if(g.pibals.length || g.tookOff)return 9;
    }
    if(L.id==='cappadocia'){
      if(g.result?.success)return 3;
      if(b.x>470)return 14;
      if(b.altitude>215 || b.maxAltitude>215)return 12;
      if(g.tookOff)return 4;
    }
    if(L.id==='albuquerque'){
      if(g.result?.success)return 6;
      if(phase==='fly' || g.tookOff)return 8;
    }
  }
  function create(ac,master){
    const album=globalThis.HB_PACKAGE?.album;
    const none=()=>{};
    if(!album)return {tick:none,reset:none,enable:none,focus:none,compare:none};
    let current=null, pending=null, requested=null, position=0,ended=false,enabled=true,focused=true;
    let last=null;
    const loading=new Map();
    function load(n){
      if(!loading.has(n)){
        const encoded=album[n].data;
        const bytes=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(encoded):
          Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
        const promise=ac.decodeAudioData(bytes.buffer).catch(error=>{
          loading.delete(n);console.warn('Aufnahme konnte nicht gelesen werden',n,error);return null;
        });
        loading.set(n,promise);
        while(loading.size>2)loading.delete(loading.keys().next().value);
      }
      return loading.get(n);
    }
    function stop(hold=false){
      pending=null;
      const old=current;current=null;
      if(!old)return;
      const now=ac.currentTime,param=old.bus.gain,tau=hold?.024:.36;
      if(hold)position=Math.max(0,now-old.since);
      param.cancelScheduledValues(now);
      param.setTargetAtTime(0,now,tau);
      old.src.stop(now+tau*6);
    }
    function run(){
      if(!enabled || !focused || !requested || ended || pending || current)return;
      const n=requested,ticket=pending=Symbol();
      load(n).then(buffer=>{
        if(ticket!==pending)return;
        pending=null;
        if(!buffer || position>=buffer.duration){ended=true;return;}
        const src=ac.createBufferSource(), bus=ac.createGain(),now=ac.currentTime;
        src.buffer=buffer;src.connect(bus).connect(master);
        bus.gain.value=0;
        const level=[0,.37,.62,.41,.42,.67,.36,.61,.38,.85,.39,.69,.43,.42,.51][n];
        bus.gain.setTargetAtTime(level,now,position?.055:n===7?.13:.49);
        current={src,bus,since:now-position};
        src.onended=()=>{
          if(current?.src===src){ended=true;current=null;}
          src.disconnect();bus.disconnect();
        };
        src.start(now,position);
      });
    }
    function pick(n){
      if(requested===n)return;
      stop();requested=n;position=0;ended=false;run();
    }
    function apply(){
      if(enabled && focused)run();
      else stop(true);
    }
    return {
      get track(){return requested?album[requested].title:'';},
      get playing(){return !!current;},
      enable(on){enabled=on;apply();},
      focus(on){focused=on;apply();},
      compare(){
        if(last?.result && last.L.low && !last.result.success){
          pick(1);focused=!document.hidden && document.hasFocus();apply();
        }
      },
      reset(){last=null;},
      tick(g,override){
        if(override || g.L.lesson){pick(null);return;}
        if(g.replay)return;
        if(last!==g && !g.L.low && !g.L.pass && !g.L.free && g.phase==='scout' && !g.pibals.length) {
          if(![6,10,3].includes(requested))pick(null);
        }
        last=g;
        const n=cue(g);
        if(n)pick(n);
        else if(g.L.low && requested!==7 && requested!==1)pick(null);
        else if(g.L.free && g.phase==='scout' && requested===5)pick(null);
      }
    };
  }
  HB.abq.score={create,cue};
})(globalThis.HB);
