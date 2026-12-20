// Eine Kopie des angehaltenen Flugs. Die beiden Luftproben sind gleich groß.
// Temperatur und Last ändern sich ausschließlich hier, nie im Flugzustand.
(function(HB) {
  'use strict';
  const {balloon,constants}=HB.physics;
  const $=id=>document.getElementById(id);
  const n=(v,d=1)=>v.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d});
  const temp=k=>n(k-273.15)+' °C';
  const kg=v=>n(v)+' kg';
  function compare(g,kelvin,unload) {
    const b={...g.st.balloon},params={...g.st.params};
    b.innerTemp=kelvin;
    if(unload && g.sandbags)params.emptyMass-=g.L.sandbagKg;
    const state={balloon:b,params};
    return balloon.computeDerived(state,0);
  }
  // Die gleiche Punktfolge erleichtert den direkten Vergleich. Ein Punkt
  // steht für jeweils fünf Kilogramm Luft, keine Moleküle in Originalgröße.
  function particles(canvas,mass,warm) {
    const random=HB.abq.paper.rng(6425);
    const c=canvas.getContext('2d'),R=canvas.width*.5;
    const fill=warm?'#ffa543':'#a9ddff',count=Math.round(mass/5);
    c.clearRect(0,0,R*2,R*2);
    c.save();c.translate(R,R);
    const glow=c.createRadialGradient(0,R*.8,1,0,0,R*1.35);
    glow.addColorStop(0,fill+'31');glow.addColorStop(1,fill+'05');
    c.fillStyle=glow;c.strokeStyle=fill+'94';c.lineWidth=1.5;
    c.beginPath();c.arc(0,0,R-2,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle=fill;
    for(let i=0;i<count;i++){
      const a=random()*Math.PI*2,r=Math.sqrt(random())*(R-10);
      c.globalAlpha=.6+random()*.4;c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r,2.38,0,Math.PI*2);c.fill();
    }
    c.restore();
  }
  function attach(close) {
    const slider=$('lab-heat');
    let flight,unload,initial;
    function render() {
      const k=Number(slider.value)+273.15,d=compare(flight,k,unload);
      const delta=d.netKg;
      $('lab-out-kg').textContent=kg(d.displacedAirMass);
      $('lab-in-kg').textContent=kg(d.innerAirMass);
      $('lab-out-temp').textContent=temp(d.outsideTemp);
      $('lab-in-temp').textContent=temp(k);
      $('lab-diff').textContent='Tragkraft '+kg(d.liftKg)+'   ·   Last '+kg(d.mass);
      $('lab-balance').textContent=Math.abs(delta)<.5?'Im Gleichgewicht.':delta>0?
        'Die Luft trägt '+kg(delta)+' mehr als nötig.':'Zum Schweben fehlen '+kg(-delta)+' Tragkraft.';
      $('lab-balance').dataset.state=delta>=0?'plus':'minus';
      $('lab-sack').textContent=unload?'Sack wieder einladen':'Einen Sack ausladen';
      $('lab-sack').setAttribute('aria-pressed',String(unload));
      slider.setAttribute('aria-valuetext',temp(k));
      slider.style.setProperty('--pos',((k-273.15-slider.min)/(slider.max-slider.min))*100+'%');
      particles($('sample-warm'),d.innerAirMass,true);
    }
    function reset() {unload=false;slider.value=initial;render();}
    function open(g) {
      flight=g;initial=g.st.balloon.innerTemp-273.15;
      const d=compare(g,g.st.balloon.innerTemp,false);
      $('lab').hidden=false;$('lab').scrollTop=0;
      $('lab-volume').textContent='Je '+n(g.st.params.volume,0)+' m³ Luft auf '+n(g.st.balloon.altitude,0)+' m Höhe';
      $('lab-sack').hidden=!g.sandbags;
      slider.min=Math.min(initial,d.outsideTemp-273.15);
      slider.max=constants.MAX_INNER_TEMP-273.15;
      particles($('sample-cold'),d.displacedAirMass,false);
      reset();
      slider.focus({preventScroll:true});
    }
    slider.oninput=render;
    $('lab-reset').onclick=reset;
    $('lab-sack').onclick=()=>{unload=!unload;render();};
    $('lab-back').onclick=close;
    return {open};
  }
  HB.abq.lab={attach,compare};
})(globalThis.HB);
