// In der Flugauswahl haben die Panoramen dieselbe Lichtquelle wie im Spiel.
// Die Schaltflächen bleiben auch ohne Bilder, mit Tastatur und Touch nutzbar.
(function(HB) {
  'use strict';
  const {tune:T,images}=HB.abq;
  const $=id=>document.getElementById(id);
  const sources={
    hover:['bluff'],
    tuebingen:['tuebingen'],bhutan:['bhutan'],tibet:['tibet'],
    salt:['windsock','albuquerque'],skim:['fire','propane'],rescue:['sand','pickup'],
    box:['rock','albuquerque'],coast:['arch','coast'],cappadocia:['valley','cappadocia'],
    heat:['propane'],wind:['windsock','albuquerque'],weight:['sand','pickup'],'weigh-air':['sleeve'],
    free:['pickup'],variants:['rock','albuquerque'],albuquerque:['rock','albuquerque'],
  };
  const scenes=new Map();
  const page=$('flights'), image=$('folio-art'), canvas=$('folio-place');
  let visible='',subject='salt';
  function show(id,force=false) {
    if(page.hidden)return;
    if(id.startsWith('free-'))id=id.slice(5);
    subject=id;
    const options=sources[id]||['pickup'];
    const item=options.find(k=>images[k])||options.at(-1);
    if(item===visible && !force)return;
    visible=item;
    const plate=images[item];
    image.hidden=!plate;canvas.hidden=!!plate;
    if(plate) {
      if(image.dataset.art!==item) {
        image.dataset.art=item;
        image.src=plate.src;
      }
      return;
    }
    const stage=T.regions.places[item]||T.regions.places.albuquerque;
    const def={...T.landscape,...stage.scene,trees:[]};
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h)return;
    const scale=Math.min(2,window.devicePixelRatio || 1);
    canvas.width=w*scale;canvas.height=h*scale;
    canvas.getContext('2d').setTransform(scale,0,0,scale,0,0);
    if(!scenes.has(item))scenes.set(item,HB.abq.createScene(canvas,def));
    const scene=scenes.get(item);
    const lens=HB.abq.projection.lens(w,h);
    scene.setCamera(item==='coast'?-160:0,h*.26/lens,lens);
    scene.setTime(27);scene.draw(w,h);scene.drawFront();
  }
  function focus(e) {
    if(e.type==='pointerover' && e.pointerType==='touch')return;
    const el=e.target.closest('section button');
    if(!el)return;
    show(el.dataset.destination||el.dataset.place||el.id.replace(/^go-/,'')||'box');
  }
  page.addEventListener('focusin',focus);
  page.addEventListener('pointerover',focus);
  window.addEventListener('resize',()=>{if(!page.hidden && !canvas.hidden)show(subject,true);});
  const rows=[...$('chapters').querySelectorAll('button')];
  for(const [i,row] of rows.entries()) {
    const order=document.createElement('span');
    order.setAttribute('aria-hidden','true');
    order.className='order';
    order.textContent=i===rows.length-1?'∞':String(i+1).padStart(2,'0');
    row.prepend(order);
  }
  HB.abq.folio={show};
})(globalThis.HB);
