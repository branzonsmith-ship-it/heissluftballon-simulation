// Das Flugbuch enthält nur Messwerte, keine Fotos und keine Kennung des Spielers.
// Alte Häkchen bleiben auch dann erhalten, wenn es dazu noch keine Messwerte gibt.
(function(HB) {
  'use strict';
  const {tune:T,low:Low}=HB.abq;
  const route=[...Low.ids,'box','coast','tuebingen','cappadocia','bhutan','tibet'];
  const destinations=Object.keys(T.regions.places);
  const free=destinations.map(id=>'free-'+id);
  const all=[...route,'hover',...free];
  const key='hb.albuquerque.book.v1';
  const limit=1e9;
  const valid=x=>Number.isFinite(x) && x>=0 && x<=limit;
  const name=id=>id==='hover'?T.low.hover.label:id==='box'?'Albuquerque':(T.low.flights[id] || T.itinerary[id] || T.crossings[id])?.label ??
    T.regions.places[id.slice(5)]?.name;
  function read() {
    const records=Object.create(null);
    try {
      const data=JSON.parse(localStorage.getItem(key));
      for(const id of all){
        const row=data?.[id];
        if(!row || ![row.count,row.wins,row.distance,row.farthest,row.peak].every(valid) ||
          row.wins>row.count || !Number.isInteger(row.count) || !Number.isInteger(row.wins))continue;
        if(row.best!=null && (!valid(row.best) || !valid(row.speed)))continue;
        records[id]=row;
      }
    }catch{ /* Privatmodus und beschädigte Einträge dürfen den Start nicht verhindern. */ }
    return records;
  }
  const book=read();
  function record(id,g) {
    const r=g.result;
    if(!r || g.L.lesson || g.L.scene.photo)return null;
    if(g.L.free)id='free-'+g.L.id;
    if(!all.includes(id))return null;
    const row=book[id]??={count:0,wins:0,distance:0,farthest:0,peak:0};
    row.count++;
    row.distance+=g.distance;
    row.peak=Math.max(row.peak,g.st.balloon.maxAltitude);
    const good=g.L.free?r.reason==='landed':r.success;
    let better=false;
    if(good) {
      row.wins++;
      const error=Math.abs(r.x-(g.L.field.x0+g.L.field.x1)/2);
      const measurement=id==='hover'?g.st.balloon.maxAltitude:g.L.free?g.distance:g.L.target?r.marker:error;
      better=row.best==null || (g.L.free?measurement>row.best:measurement<row.best);
      if(better){row.best=measurement;row.speed=r.speed??0;}
      row.farthest=Math.max(row.farthest,g.distance);
    }
    try{localStorage.setItem(key,JSON.stringify(book));}catch{}
    return {better,first:good && row.wins===1,id};
  }
  const number=(n,dec=1)=>n.toFixed(dec).replace('.',',');
  const distance=n=>n<1000?number(n,n<100?1:0)+' m':number(n/1000,2)+' km';
  function best(id) {
    const row=book[id];
    if(!row?.count)return '';
    if(row.best==null)return row.count===1?'Ein Versuch':row.count+' Versuche';
    const title=id==='hover'?'Niedrigste Gipfelhöhe':free.includes(id)?'Weiteste Fahrt':id==='coast'||id==='box'||id==='tibet'?'Abstand zum X':'Abstand zur Feldmitte';
    return title+'  '+distance(row.best);
  }
  function total() {
    const rows=Object.values(book);
    return {count:rows.reduce((v,r)=>v+r.count,0),distance:rows.reduce((v,r)=>v+r.distance,0),
      peak:Math.max(0,...rows.map(r=>r.peak))};
  }
  function render(completed,choose) {
    const $=id=>document.getElementById(id);
    const stats=total(), done=route.filter(id=>completed.has(id)).length;
    $('log-count').textContent=done+' von '+route.length+' Etappen';
    $('log-total').textContent=stats.count?
      distance(stats.distance)+' gefahren  ·  '+distance(stats.peak)+' Gipfelhöhe':
      'Hier erscheinen deine besten Landungen.';
    const contents=$('log-entries');contents.replaceChildren();
    const ids=[...route,...['hover',...free].filter(id=>book[id]?.count)];
    for(const id of ids){
      const el=document.createElement('button'), title=document.createElement('span'), info=document.createElement('small');
      const freeFlight=free.includes(id);
      title.textContent=(freeFlight?'Frei · ':'')+name(id);
      info.textContent=best(id) || (completed.has(id)?'Geschafft':'Noch offen');
      el.dataset.destination=id;
      el.append(title,info);
      el.onclick=()=>choose(id);
      contents.append(el);
    }
  }
  HB.abq.log={route,name,total,record,render,best,distance};
})(globalThis.HB);
