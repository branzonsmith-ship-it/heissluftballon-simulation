// Der Schnitt durch die Halle ist nur eine Ansicht am Boden. Alle Werte
// stammen aus demselben vorbereiteten Ballon, mit dem man danach startet.
(function(HB){
  'use strict';
  const K=HB.abq.tune.hangar;
  const paper=HB.abq.paper;
  const kg=x=>x+' kg';
  function measure(g){
    const {mass,equilibriumTemp}=g.st.derived;
    return {
      dry:g.L.emptyMass, people:mass-g.st.params.emptyMass,
      ballast:g.sandbags*g.L.sandbagKg, mass, inside:equilibriumTemp-273.15,
    };
  }
  function display(g){
    const $=id=>document.getElementById(id);
    const {dry,people,ballast,mass,inside}=measure(g);
    $('dry-mass').textContent=kg(dry);
    $('crew').textContent=g.L.passengers+(g.L.passengers===1?' Person':' Personen');
    $('crew-mass').textContent=kg(people);
    $('sand-count').textContent=g.sandbags+(g.sandbags===1?' Sack':' Säcke')+' à '+kg(g.L.sandbagKg);
    $('sand-mass').textContent=kg(ballast);
    $('mass').textContent=kg(mass);
    $('equilibrium').textContent=inside.toFixed(1).replace('.',',')+' °C';
    $('unload').disabled=g.sandbags<=1;
    $('add-load').disabled=g.sandbags>=g.capacity;
  }
  // Ein Stück gefaltetes Segeltuch, im Gegenlicht fast schwarz.
  const fabric='M-8 -83 L-15 -93 L-9 -96 L-5 -94 L1 -97 L10 -93 L13 -95 L8 -83 Q12 -75 20 -70 L25 -58 L24 -56 L26 -51 L28 -16 L31 -9 L29 -7 L31 -3 Q26 1 11 0 L-17 0 Q-32 -1 -30 -5 L-28 -11 L-29 -14 L-27 -20 L-25 -54 Q-24 -66 -19 -68 L-12 -75 Z';
  function sack(c,x,y,size,index,mass){
    c.save();c.translate(x,y);c.scale(size/100,size/100);
    c.transform(1,0,[.016,-.05,.065][index%3],1,0,0);
    const dye=c.createLinearGradient(-34,0,34,0);
    for(const [t,col] of K.tones)dye.addColorStop(t,col);
    if(size>=K.close){
      c.strokeStyle='#4b2b25';c.lineWidth=1.8;
      c.stroke(new Path2D('M-7 -83 C-39 -115 15 -127 7 -85'));
      c.lineWidth=.73;c.strokeStyle='#f9b561';
      c.stroke(new Path2D('M-7 -83 C-37 -115 15 -125 7 -85'));
    }
    const body=new Path2D(fabric);
    c.fillStyle=dye;c.fill(body);
    if(size>=K.close){
      c.save();c.clip(body);
      const rng=paper.rng(K.seed+index);
      c.fillStyle='#49213182';
      for(const path of ['M-7 -86L-26 -45L-9 -63Z','M-38 -8L-11 -22L-36 -14Z','M5 -84L25 -60L13 -69Z','M3 -85L12 -49L10 -69Z','M38 -36L17 -26L30 -29Z','M35 -13L6 -23L40 -6Z','M-40 0L45 2L5 -6L-7 -5L-34 -12Z'])c.fill(new Path2D(path));
      c.fillStyle='#ffdc8c95';
      for(const path of ['M6 -83L23 -61L11 -81Z','M37 -17L15 -25L40 -12Z','M8 -24L26 -20L31 -20Z','M11 -86L12 -104L19 -96Z','M1 -84L-3 -94L0 -100Z'])c.fill(new Path2D(path));
      c.strokeStyle='#ffddb44a';c.lineWidth=.65;
      c.stroke(new Path2D('M-14 -73 L-20 -56 L-23 -7 L24 -7 L22 -57 L16 -71'));
      c.fillStyle='#fae1acbc';c.font='600 10.5px Helvetica,Arial,sans-serif';c.textAlign='center';
      c.fillText(kg(mass),0,-32);
      for(let i=0;i<K.fibers;i++){
        c.fillStyle=i%2?'#ffcf921c':'#170e231c';
        c.fillRect(rng()*80-40,-rng()*100,.42,1.2);
      }
      c.restore();
    }
    c.fillStyle='#251829';c.fillRect(-12,-85,24,4);
    c.fillStyle='#f9b555';c.fillRect(4,-85,8,2);
    c.restore();
  }
  function hangar(c,g,W,H){
    const narrow=W<=K.compact || H>W;
    const floor=H*(narrow?K.mobileFloor:K.floor);
    const left=narrow?0:W*K.door;
    function cut(ink,...path) {
      c.beginPath();c.moveTo(path[0],path[1]);
      for(let i=2;i<path.length;i+=2)c.lineTo(path[i],path[i+1]);
      c.closePath();c.fillStyle=ink;c.fill();
    }
    c.save();
    // Ein schräger Lichtkeil führt vom offenen Tor bis zur Waage.
    cut('#171828',0,floor,W,floor,W,H,0,H);
    cut('#d49150',left,floor,W,floor,W,H,left-W*.46,H);
    cut('#f9c275',left+W*.025,floor,W,floor,W,H*.927,left-W*.176,H*.927);
    cut('#211923',W*.963,floor,W,floor,W,H,W*.829,H);
    if(!narrow){
      cut('#121526',0,0,left,0,left,floor,left-W*.46,H,0,H);
      cut('#0d1222',0,0,left,0,left*.77,floor,0,H);
      cut('#38252b',left,0,left+W*.011,0,left+W*.011,floor,left,floor);
      cut('#101221',left,0,W,0,W,H*.04,left,H*.15);
      cut('#0f1120',left,0,left+W*.16,H*.09,left,H*.32);
      cut('#242338',W*.96,0,W,0,W,floor,W*.965,floor);
    }
    const size=Math.min(W*(narrow?K.mobileSize:K.size),H*K.maxHeight);
    const y=floor+(H-floor)*K.stand;
    for(let i=0;i<g.sandbags;i++){
      const x=W*(narrow ? .51 : .723)+(i-(g.sandbags-1)/2)*K.interval*size;
      const offset=[.01,0,.027][i%3]*size;
      cut('#342032',x+size*.26,y+offset,x-size*.26,y+offset,x-size*1.89,y+size*.27,x-size*1.73,y+size*.323,x-size*1.29,y+size*.315);
      sack(c,x,y+offset,size,i,g.L.sandbagKg);
    }
    c.restore();
  }
  HB.abq.loadout={measure,display,sack,hangar};
})(globalThis.HB);
