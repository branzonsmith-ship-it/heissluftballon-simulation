// Eine eigenständige HTML-Datei mit den Originalmodulen und Bildplatten. Kein Server nötig.
// node prototypes/d-albuquerque/tools/bundle.js [ziel.html]
const fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '..'), root = path.join(dir, '..', '..');
const args=process.argv.slice(2);
const studio=args.includes('--studio');
const album=args.includes('--album');
const out = args.find(arg=>!arg.startsWith('--')) || path.join(dir, 'dist', album?'private.html':studio?'studio.html':'d-albuquerque.html');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const moduleURL = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const geometry = moduleURL(read('parallax/geometry.js'));
const pack = {
  'wind/importer.js': moduleURL(read('wind/importer.js')),
  'wind/index.js': moduleURL(read('wind/index.js')),
  'parallax/index.js': moduleURL(read('parallax/index.js').replaceAll("'./geometry.js'", JSON.stringify(geometry))),
};
// Nur auf ausdrücklichen Wunsch. Die normale HTML-Datei und CI enthalten keine
// Aufnahmen. Es gibt weder Netzwerkzugriffe noch eine Musikauswahl im Spiel.
if(album){
  if(studio)throw Error('Die private Hörfassung und die Werkstatt sind getrennt.');
  const {tracks}=require('../../../docs/feel/opening/sound/album.cjs');
  const {filename}=require('../../../docs/feel/opening/sound/references.cjs');
  pack.album={};
  for(const t of tracks){
    const file=path.join(root,'dist','tonspur','album',filename(t));
    const data=fs.readFileSync(file);
    if(data.toString('ascii',4,8)!=='ftyp' || data.length<500000)throw Error('Aufnahme prüfen: '+t.title);
    pack.album[t.number]={title:t.title,data:data.toString('base64')};
  }
}
for(const file of require('./plates.cjs')) {
  pack[file]='data:image/png;base64,'+fs.readFileSync(path.join(root,file),'base64');
}
for(const file of Object.values(HB.abq.tune.localPlates)) {
  pack[file]='data:image/webp;base64,'+fs.readFileSync(path.join(dir,file),'base64');
}
for (const id of Object.keys(HB.abq.tune.regions.places)) {
  const profile='wind/profiles/'+id+'.json';
  pack[profile]=JSON.parse(read(profile));
}

const escape = source => source.replace(/<\/script/gi, '<\\/script');
let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
html=html.replace('game/type/fraunces.woff2','data:font/woff2;base64,'+fs.readFileSync(path.join(dir,'game/type/fraunces.woff2'),'base64'))
  .replace('</head>',()=>'<!---->\n<!-- '+fs.readFileSync(path.join(dir,'game/type/OFL.txt'),'utf8').replaceAll('--','—')+' -->\n</head>');
if(studio) {
  const panel=fs.readFileSync(path.join(__dirname,'studio.html'),'utf8');
  html=html.replace('</nav>','<button data-panel="studio">Werkstatt</button></nav>')
    .replace('<section id="chapters"',()=>panel+'<section id="chapters"');
}
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  const code = fs.readFileSync(path.join(dir, src), 'utf8');
  return `<script>/* ${src} */\n${escape(code)}\n</script>`;
});
const adapter = fs.readFileSync(path.join(dir, 'game/modules.mjs'), 'utf8');
html = html.replace('</head>', () => `\n  <script>globalThis.HB_PACKAGE = ${escape(JSON.stringify(pack))};</script></head>`);
html = html.replace('<script type="module" src="game/modules.mjs"></script>',
  () => `<script type="module">\n${escape(adapter)}\n</script>`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('geschrieben', out, (Buffer.byteLength(html) / 1024 / 1024).toFixed(1), 'MiB');
