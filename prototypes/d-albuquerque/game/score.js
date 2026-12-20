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
    let current=null,pending=null,focused=true,enabled=true,position=0,number=0;
    let next=0,last=null,top=false;
    const queue=[7,8,1,6,9,2,11,10,4,12,14,3,13,5];
    const following=n=>queue[(queue.indexOf(n)+1)%queue.length];
    const levels=[0,.37,.62,.41,.42,.67,.36,.61,.38,.85,.39,.69,.43,.42,.51];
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
    function fade(node,length) {
      const now=ac.currentTime,param=node.bus.gain;
      if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now);
      else {const v=param.value;param.cancelScheduledValues(now);param.setValueAtTime(v,now);}
      param.linearRampToValueAtTime(0,now+length);
      node.src.stop(now+length+.025);
    }
    function chooseNext(){
      const n=next && next!==number && next!==5?next:following(number);
      return n===5 && !top?7:n;
    }
    // Ein Ortswechsel merkt nur den nächsten Titel vor. Die Aufnahme läuft
    // über das Aufsetzen, die Pause zwischen den Flügen und den Neustart.
    function enter(n,offset=0,blend=0) {
      if(!n || pending || !enabled || !focused)return;
      const ticket=pending=Symbol();
      load(n).then(buffer=>{
        if(ticket!==pending)return;
        pending=null;
        if(!buffer){next=following(n);return;}
        const now=ac.currentTime,src=ac.createBufferSource(),bus=ac.createGain();
        if(offset>=buffer.duration)offset=0;
        if(current)fade(current,blend||.1);
        number=n;position=offset;
        src.buffer=buffer;src.connect(bus).connect(master);
        bus.gain.setValueAtTime(0,now);
        bus.gain.linearRampToValueAtTime(levels[n],now+(blend|| (offset?.095:.55)));
        current={src,bus,since:now-offset,end:now+buffer.duration-offset};
        src.onended=()=>{
          src.disconnect();bus.disconnect();
          if(current?.src===src){
            current=null;position=0;
            if(!pending)enter(chooseNext());
          }
        };
        src.start(now,offset);
      });
    }
    function apply(){
      if(enabled && focused){
        if(!current && number)enter(number,position);
        return;
      }
      pending=null;
      if(current){
        position=Math.max(0,ac.currentTime-current.since);
        fade(current,.065);current=null;
      }
    }
    return {
      get track(){return number?album[number].title:'';},
      get playing(){return !!current;},
      enable(on){enabled=on;apply();},
      focus(on){focused=on;apply();},
      compare(){if(last?.L.low && last.result && !last.result.success)next=1;},
      reset(){last=null;},
      tick(g,override){
        if(override || g.replay || !enabled || !focused)return;
        if(last!==g){last=g;top=false;}
        const suggestion=cue(g);
        if(suggestion && suggestion!==number)next=suggestion;
        if(g.summitAt!=null && !top && !pending){
          top=true;
          if(number!==5)enter(5,0,6.5);
          return;
        }
        if(!current && !pending && suggestion && (g.tookOff || g.phase==='fly' && !g.L.low))enter(suggestion);
        if(!current || pending)return;
        const remaining=current.end-ac.currentTime;
        if(remaining<10)load(chooseNext());
        if(remaining<3.6)enter(chooseNext(),0,Math.max(.15,remaining));
      },
    };
  }
  HB.abq.score={create,cue};
})(globalThis.HB);
