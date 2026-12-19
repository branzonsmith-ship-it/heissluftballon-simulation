// Auflösungen aus der Datei, Projektionsmaße aus dem Spiel. Alle Breiten in physischen Pixeln.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const game = path.resolve(__dirname, '../../../../prototypes/d-albuquerque/game');

function readWebP(file) {
  const b = fs.readFileSync(path.join(game, '..', file));
  const tag = p => b.toString('ascii',p,p+4);
  assert(tag(0) === 'RIFF' && tag(8) === 'WEBP' && b.readUInt32LE(4) + 8 === b.length, file);
  for (let i=12; i+8<=b.length;) {
    const n=b.readUInt32LE(i+4), p=i+8;
    assert(p+n<=b.length, file);
    let width, height;
    switch (tag(i)) {
      case 'VP8X':
        assert(n>=10, file);
        width=1+b.readUIntLE(p+4,3);
        height=1+b.readUIntLE(p+7,3);
        break;
      case 'VP8 ':
        assert(n>=10 && b.readUIntLE(p+3,3)===0x2a019d, file);
        width=b.readUInt16LE(p+6) & 0x3fff;
        height=b.readUInt16LE(p+8) & 0x3fff;
        break;
      case 'VP8L': {
        assert(n>=5 && b[p]===0x2f, file);
        const size=b.readUInt32LE(p+1);
        width=1+(size & 0x3fff);
        height=1+((size>>>14) & 0x3fff);
        break;
      }
      default:
        i=p+n+(n%2);
        continue;
    }
    assert(width && height, file);
    return {file,width,height};
  }
  throw Error('Bildmaße fehlen in '+file);
}

globalThis.HB = {abq:{}};
require(path.join(game, 'tuning.js'));
require(path.join(game, 'projection.js'));
const {tune:{landscape, car, localPlates}, projection} = globalThis.HB.abq;
const first = readWebP('game/ridge.webp');
const current = readWebP(localPlates[landscape.crest.art]);
const truck = readWebP(localPlates.truck);
for (const a of [first,current,truck]) console.log(a.file, a.width+' × '+a.height);
assert.equal(truck.width*car.height, truck.height*car.source, 'Falsches Seitenverhältnis am Wagen');

let warnings = 0;
function check(name, image, target) {
  const factor=target/image.width;
  const over=factor>1+1e-10;
  if (over) warnings++;
  console.log('  '+name+' · '+Math.ceil(target)+' px · '+factor.toFixed(2).replace('.',',')+'× · '+(over?'vergrößert':'nativ ausreichend'));
}
for (const [w,h] of [[2648,1900],[3840,2160]]) {
  const k=projection.lens(w,h);
  const {project}=projection.create(w,h,k,h*landscape.horizon,()=>({x:w/2,y:h,k}));
  const mountain=projection.place(project,landscape.crest,current);
  const boardWidth=w*115/100; // Seitliche Reserve bei festem Seitenverhältnis.
  console.log('\n'+w+' × '+h);
  check('Flug 07 · Sandia', current, mountain.width);
  check('Flug 07 · Wagen', truck, k*car.width);
  check('Entwurf A · Flanke', first, boardWidth);
  check('Entwurf B · Sandia', current, boardWidth);
  check('Entwurf · Wagen bei 15 % Bildbreite', truck, w*0.15);
}
console.log('\n'+warnings+' Vergrößerungen. Entwurfsmaße sind Sollwerte.');
if (warnings && process.argv.includes('--strict')) process.exitCode = 1;
