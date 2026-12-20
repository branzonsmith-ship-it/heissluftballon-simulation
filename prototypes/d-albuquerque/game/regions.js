// Windprofil und Kulisse sind unabhängig. Ein Wetterwechsel setzt den Rundflug zurück.
(function(HB) {
  'use strict';
  const T=HB.abq.tune, K=T.regions;
  const $=id=>document.getElementById(id);
  let profile=null, custom=null;
  function imported(data) {
    if(data?.hourly) {
      if(data.hourly_units && Object.entries(data.hourly_units).some(([k,v])=>k.startsWith('wind_speed_') && !['ms','m/s','m s⁻¹'].includes(v)))
        throw Error('Windgeschwindigkeit bitte in m/s exportieren.');
      data=HB.abq.convertWeather(data,{axisDeg:K.axis,everyHours:1});
    }
    if (!Array.isArray(data?.layers) || data.layers.length>K.maxLayers)throw Error('Windschichten fehlen.');
    for(const l of data.layers) {
      if((!Number.isFinite(l.speed) && !l.keys?.length) || !Number.isFinite(l.from) || (l.to!=null && !Number.isFinite(l.to)))throw Error('Schichthöhe oder Windgeschwindigkeit fehlt.');
      if(l.keys && (!Array.isArray(l.keys) || l.keys.some(k=>!Number.isFinite(k.speed) || !Number.isFinite(k.t))))throw Error('Zeit oder Windgeschwindigkeit fehlt.');
      for(const row of [l,...(l.keys||[])]) {
        for(const k of ['speed','dir','gust','t'])if(row[k]!=null && !Number.isFinite(row[k]))throw Error('Ungültiger Messwert.');
      }
    }
    const p={...data,t0:Number.isFinite(data.t0)?data.t0:K.hour};
    const field=HB.abq.createWindField(p);
    for(const z of [0,T.trim.lower,T.trim.upper]) {
      if(!field.real || !Number.isFinite(field.wind(0,z,0).u))throw Error('Ungültiges Windprofil.');
    }
    return p;
  }
  function make(id,level,weather=profile,photo=custom) {
    const place=K.places[id];
    if(!place || !HB.abq.profiles)throw Error('Bitte die vollständige HTML-Datei öffnen.');
    const windProfile=weather || {...HB.abq.profiles[id],t0:place.hour};
    const scene={...T.landscape,...place.scene};
    if(scene.mist && windProfile.fog) {
      const fog=windProfile.fog;
      const band=fog.keys?.find(k=>k.t===windProfile.t0);
      if(Number.isFinite(band?.density) && Number.isFinite(fog.x1))scene.mist={...scene.mist,x1:fog.x1,density:band.density};
    }
    if(photo)Object.assign(scene,{kind:'photo',photo,layers:[]});
    const label=photo?'Panorama':place.name;
    return {...level, free:true, id, label, scene, windProfile, lines:[], world:{x0:-K.range,x1:K.range}};
  }
  // Ein zeitlich fester Schnitt durch den Wind am Startplatz. Lineare
  // Zwischenwerte an den Mittelpunkten gleich dicker Schichten. Ihre Übergänge
  // und die Bodenreibung übernimmt das gemeinsame Windmodul wie beim Grundkurs.
  function archiveProfile(knots) {
    const {step,hour}=T.archive,layers=[];
    let i=1;
    for(let z=0;z<=knots.at(-1)[0];z+=step) {
      while(i<knots.length-1 && z>knots[i][0])i++;
      const [a,u]=knots[i-1],[b,v]=knots[i];
      const speed=u+(v-u)*Math.max(0,(z-a)/(b-a));
      layers.push({from:z-step/2,to:z+step/2,speed});
    }
    layers.at(-1).to=null;
    return {layers,blend:step,t0:hour,axisDeg:0};
  }
  // Der Pilot erfährt die Strömungen über die Sonde und den Flug.
  function morning(index) {
    const m=T.mornings[index],level=HB.abq.level;
    if(m?.north)return {...level,morning:index,groundTemp:m.temp,seed:Number(m.date.replaceAll('-','')),
      windProfile:archiveProfile(m.north),analysis:m.date};
    if(!m?.bands)return level;
    const layers=m.bands.map(([to,speed,gust],i)=>({
      id:'band-'+i,from:i?m.bands[i-1][0]:-100,to,speed,gust,
    }));
    return {...level,morning:index,crossing:m.crossing,
      windProfile:{layers,seed:m.seed,blend:m.blend,t0:T.wind.hour},
      scene:{...T.landscape,dawn:m.dawn,offset:m.offset},
    };
  }
  // Ein Ausflug endet erst am Boden. Die Etappen behalten ihre Kursgrenzen.
  function roam(id,level,weather=profile,photo=custom) {
    const source=make(id,level,weather,photo);
    const scene={...source.scene,roam:true};
    const place=T.evening.places[id];
    if(!photo && place) {
      Object.assign(scene,{evening:place,horizon:place.horizon,trees:[],layers:[],
        fore:{...scene.fore,dye:place.bank},lighting:{...scene.lighting,side:place.side,run:2.55,cast:.73,warmth:1.04}});
    }
    // Im Tal hält sich die bodennahe Luft über dem Startplatz. Für den
    // Streckenflug bereits am Boden eine höhere, frei änderbare Stufe vorwählen.
    const initialHeight=id==='cappadocia' && !weather?T.trim.steps[2]:T.trim.lower;
    return {...source,world:null,target:null,river:null,initialHeight,scene};
  }
  function leg(id) {
    const area=T.crossings[id];
    if(area) {
      const {winds,...data}=area;
      const layers=winds.map(([to,speed],i)=>({from:i?winds[i-1][0]:-100,to,speed}));
      return {...HB.abq.level,...data,id,free:false,leg:true,lines:[],
        scene:{...T.landscape,kind:'pass',area,id,trees:[],layers:[]},
        windProfile:{layers,blend:21,t0:7,axisDeg:0}};
    }
    const level=make(id,HB.abq.level,null,null);
    return {...level,...T.itinerary[id],free:false,leg:true,river:null};
  }
  function bind(start) {
    const weather=$('weather'), panorama=$('panorama'), status=$('import-status');
    let waiting=0;
    async function read(input,fn) {
      const file=input.files[0]; if(!file)return;
      waiting++; $('studio-free').disabled=true;
      try {
        if(file.size>K.maxMB*1024*1024)throw Error('Datei ist zu groß.');
        await fn(file);
        status.textContent='Nur für diese Sitzung geladen.';
      } catch(e) {status.textContent='Import fehlgeschlagen. '+e.message;}
      finally {input.value=''; $('studio-free').disabled=--waiting>0;}
    }
    weather.onchange=()=>read(weather,async file=>{
      profile=imported(JSON.parse(await file.text()));
      $('wind-name').textContent=file.name;
    });
    panorama.onchange=()=>read(panorama,async file=>{
      const img=new Image(), url=URL.createObjectURL(file);
      try {
        img.src=url; await img.decode();
        if(img.width<img.height)throw Error('Für den Horizont ein Querformat wählen.');
        custom=img; $('photo-name').textContent=file.name;
      } finally {URL.revokeObjectURL(url);}
    });
    $('clear-imports').onclick=()=>{
      profile=custom=null;
      $('wind-name').textContent='Windprofil …';
      $('photo-name').textContent='Panorama …';
      status.textContent='';
    };
    $('studio-free').onclick=()=>{
      try {start(roam($('place').value,HB.abq.level));}
      catch(e) {status.textContent=e.message;}
    };
  }
  HB.abq.regions={bind,make,roam,leg,imported,morning};
})(globalThis.HB);
