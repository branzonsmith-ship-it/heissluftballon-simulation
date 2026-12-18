// Unveränderte Freisteller aus dem gemeinsamen Bildarchiv. Auch im Offline-Paket nur einmal laden.
(function(HB) {
  'use strict';
  const images={};
  const source = name => 'sandbox/assets/plates/' + name + '.png';
  for(const [id,file] of Object.entries(HB.abq.tune.plates)) {
    const path=source(file);
    const img=new Image();
    img.onload=()=>{img.ready=true;};
    const base=new URL(globalThis.HB_ROOT || '../../',location.href);
    img.src=globalThis.HB_PACKAGE?.[path] || new URL(path,base).href;
    images[id]=img;
  }
  for(const [id,file] of Object.entries(HB.abq.tune.localPlates)) {
    const img=new Image();
    img.onload=()=>{img.ready=true;};
    img.src=globalThis.HB_PACKAGE?.[file] || new URL(file,location.href).href;
    images[id]=img;
  }
  HB.abq.images=images;
})(globalThis.HB);
