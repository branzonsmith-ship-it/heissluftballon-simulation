// Brian Eno · Another Green World. Die Musik hat eine eigene Zeitachse.
// Die Partitur bekommt weder einen Ort noch eine Höhe oder ein Ergebnis.
(function(HB){
  'use strict';
  const sequence=Object.freeze([7,8,9,4,5,11,14,13,2,10,1,6,12,3]);
  const levels=[0,.37,.62,.41,.42,.67,.36,.61,.38,.85,.39,.69,.43,.42,.51];
  const next=n=>sequence[(sequence.indexOf(n)+1)%sequence.length];
  const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
  // Energiemessung in 80-ms-Fenstern. Die Übergänge folgen tatsächlichen
  // Einsätzen und Atempausen, auch bei Stücken ohne regelmäßigen Takt.
  const interval=.08;
  function analyse(buffer){
    const data=buffer.getChannelData(0),stride=Math.round(interval*buffer.sampleRate);
    const energy=new Float32Array(Math.ceil(data.length/stride));
    for(let i=0;i<energy.length;i++){
      const lo=i*stride,hi=Math.min(lo+stride,data.length);
      let v=0;
      for(let j=lo;j<hi;j+=11)v+=data[j]*data[j];
      energy[i]=Math.max(-66,10*Math.log10(v*11/(hi-lo)+1e-10));
    }
    function mean(i,from,to){
      let sum=0;
      for(let j=from;j<=to;j++)sum+=energy[clamp(i+j,0,energy.length-1)];
      return sum/(to-from+1);
    }
    const contour=new Float32Array(energy.length),accent=new Float32Array(energy.length);
    for(let i=0;i<energy.length;i++){
      contour[i]=mean(i,-17,17);
      const change=mean(i,0,5)-mean(i,-9,-1);
      const swell=mean(i,1,19)-mean(i,-21,-1);
      accent[i]=change*.66+swell*.34;
    }
    const sorted=contour.slice().sort(),low=sorted[Math.floor(sorted.length*.12)],high=sorted[Math.floor(sorted.length*.91)];
    // Kein Anheben des Pegels und kein Beschleunigen des Tonbandes.
    return {
      expression(at){
        const f=clamp(at/interval,0,contour.length-1),i=Math.floor(f),p=contour[i];
        return clamp((p+((contour[i+1]??p)-p)*(f-i)-low)/Math.max(3,high-low),0,1);
      },
      mark(at,lo,hi,preferred,sign){
        let t=preferred,best=.17;
        for(let i=Math.ceil((at+lo)/interval);i*interval<=at+hi && i<accent.length;i++){
          const delay=i*interval-at;
          const weight=sign*accent[i]-Math.abs(delay-preferred)*1.5/(hi-lo);
          if(weight>best){best=weight;t=delay;}
        }
        return t;
      }
    };
  }
  // Schwarz liegt in einer musikalischen Senke. Mit dem nächsten Anstieg
  // kommt die Landschaft zurück. Ein stummer Flug hat dieselben Ruhezeiten.
  function passage(mark){
    if(!mark)return {dark:2.6,open:3.65,clear:7.35};
    const dark=mark(2.42,3.54,2.7,-1);
    const open=mark(dark+.91,dark+2.68,dark+1.23,1);
    return {dark,open,clear:mark(open+3.68,open+5.9,open+4.1,1)};
  }
  function finale(mark){
    if(!mark)return null;
    return [0,mark(10.6,20.8,13.6,1),mark(24,41,32,-1),mark(45,68,58,1),mark(73,98,81,1)];
  }
  // Für Aufnahme und Wiederholung gelten dieselben, am Pass gefundenen
  // Zeitpunkte. Die Flugphysik und sämtliche Eingaben laufen unberührt.
  function evening(g){
    if(g.summitAt==null)return -1;
    const t=(g.simT-g.summitAt)/g.L.timeScale,p=g.phrases;
    if(!p)return t;
    const film=[0,13.6,32,58,81];
    for(let i=1;i<p.length;i++){
      if(t<=p[i])return film[i-1]+(film[i]-film[i-1])*(t-p[i-1])/(p[i]-p[i-1]);
    }
    return film.at(-1)+t-p.at(-1);
  }
  function create(ac,master){
    const album=globalThis.HB_PACKAGE?.album;
    const none=()=>{};
    if(!album)return {tick:none,enable:none,focus:none};
    let current=null,pending=null,focused=true,enabled=true,position=0,number=0,started=false;
    const loading=new Map();
    function load(n){
      if(!loading.has(n)){
        const encoded=album[n].data;
        const bytes=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(encoded):
          Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
        const promise=ac.decodeAudioData(bytes.buffer).then(buffer=>({buffer,map:analyse(buffer)})).catch(error=>{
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
    function enter(n,offset=0) {
      if(pending || !enabled || !focused || current)return;
      const ticket=pending=Symbol();
      load(n).then(recording=>{
        if(ticket!==pending)return;
        pending=null;
        if(!recording){number=next(n);position=0;return;}
        const {buffer,map}=recording;
        if(offset>=buffer.duration)offset=0;
        const now=ac.currentTime,src=ac.createBufferSource(),bus=ac.createGain();
        number=n;position=offset;
        src.buffer=buffer;src.connect(bus).connect(master);
        bus.gain.setValueAtTime(0,now);
        bus.gain.linearRampToValueAtTime(levels[n],now+(offset?.095:.21));
        current={src,bus,map,since:now-offset,end:now+buffer.duration-offset};
        src.onended=()=>{
          src.disconnect();bus.disconnect();
          if(current?.src===src){
            current=null;position=0;number=next(n);enter(number);
          }
        };
        src.start(now,offset);
      });
    }
    function apply(){
      if(enabled && focused){
        if(!current && started)enter(number||sequence[0],position);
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
      get mark(){return current?.map.mark.bind(null,ac.currentTime-current.since);},
      get expression(){return current?.map.expression(ac.currentTime-current.since)??.5;},
      enable(on){enabled=on;apply();},
      focus(on){focused=on;apply();},
      tick(flying,override){
        if(override)return;
        if(flying)started=true;
        if(!started||!focused||!enabled)return;
        if(!current && !pending)enter(number||sequence[0],position);
        if(current && current.end-ac.currentTime<15)load(next(number));
      },
    };
  }
  HB.abq.score={create,sequence,analyse,evening,passage,finale};
})(globalThis.HB);
