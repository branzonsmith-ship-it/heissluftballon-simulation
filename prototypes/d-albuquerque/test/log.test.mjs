import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
for(const name of ['state','physics/constants','physics/atmosphere','physics/balloon'])require('../../../src/'+name);
for(const name of ['wind','tuning','level','sim','low'])require('../game/'+name);
let saved='{"box":{"count":"x"},"salt":{"count":5,"wins":5,"distance":2,"peak":9},"__proto__":{}}';
globalThis.localStorage={getItem:()=>saved,setItem:(key,v)=>{saved=v;}};
function reload(){
  delete require.cache[require.resolve('../game/log.js')];
  require('../game/log.js');
  return HB.abq.log;
}
const log=reload(),L=HB.abq.low;
assert.equal(log.total().count,0);
for(const at of [4,10,26,12]){
  const game=L.create('salt');L.start(game,at);
  while(!game.result)L.advance(game,.05);
  log.record('salt',game);
}
const data=JSON.parse(saved);
assert.equal(data.salt.count,4);
assert.equal(data.salt.wins,2);
assert.ok(data.salt.best<1);
assert.equal(log.best('salt'),reload().best('salt'));
assert.ok(log.total().peak>1 && log.total().distance>50);
globalThis.localStorage={getItem:()=>{throw Error();},setItem:()=>{throw Error();}};
const transient=reload();
assert.equal(transient.total().count,0);
const g=L.create('rescue');L.start(g,6);L.advance(g,16);
assert.equal(transient.record('rescue',g).first,true);
console.log('Flugbuch mit und ohne Browserspeicher geprüft.');
