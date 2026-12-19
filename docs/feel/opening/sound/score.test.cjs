// Eingespeiste Systemuhr, echter Flug. Die Aufnahme bleibt außerhalb des Repositorys.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const player=require('../pass/build.cjs'),model=require('../pass/model.cjs');
const source=fs.readFileSync(__dirname+'/score.js','utf8');
const flightScore=vm.runInNewContext(source+'\nflightScore',{Uint8Array,atob,console});
const K=PassSettings.music;
const track='UklGRg==';
function setup(){
 const events=[],param={value:0,setValueAtTime(v){this.value=v},
   linearRampToValueAtTime(v){this.value=v},cancelScheduledValues(){}};
 const node={connect(n){return n},disconnect(){}};
 const ctx={currentTime:0,decodeAudioData:async bytes=>{
   assert.equal(Buffer.from(bytes).toString(),'RIFF');events.push('decode');return {};
 },createBufferSource(){return {...node,start(){events.push('start');ctx.source=this}}},
 createGain(){return {...node,gain:param}},
 suspend:async()=>events.push('suspend'),resume:async()=>events.push('resume')};
 return {ctx,events,param,m:flightScore(track,K)};
}
(async()=>{
 const plain=player(),withMusic=player(track);
 assert(!plain.includes('function flightScore('));
 assert(withMusic.includes('flightScore("'+track+'",PassSettings.music)'));
 assert.throws(()=>player('</script>'));
 for(const html of [plain,withMusic]){
   assert(!/<input\b|\bFileReader\b|\bMediaRecorder\b|bugreport\.js|\bid="audition"/.test(html));
 }
 const {m,ctx,events,param}=setup();
 await m.prepare(ctx);
 for(let i=0;i<41;i++){
   const sim=model();sim.press('start');
   for(let f=1;f<=120;f++){
     sim.advance(1/60);
     const state=sim.read();
     if(!state.grounded)m.lift();
     if(!i&&state.grounded)assert.deepEqual(events,['decode']);
     if(!i&&!state.grounded){
       assert.deepEqual(events,['decode','start']);
       assert(!state.burning);
     }
   }
   await m.prepare(ctx);
 }
 assert.deepEqual(events,['decode','start']);
 m.mute(true);assert.equal(param.value,0);
 m.mute(false);assert.equal(param.value,K.gain);
 m.hidden(true);m.hidden(false);ctx.source.onended();m.lift();m.mute(false);
 assert.deepEqual(events,['decode','start','suspend','resume']);
 const late=setup();
 late.m.lift();late.m.mute(true);
 await late.m.prepare(undefined);await late.m.prepare(late.ctx);
 assert.deepEqual(late.events,['decode']);late.m.mute(false);
 assert.deepEqual(late.events,['decode','start']);
 const background=setup();
 const decoding=background.m.prepare(background.ctx);
 background.m.lift();background.m.hidden(true);await decoding;
 assert.deepEqual(background.events,['decode','suspend']);
 background.m.hidden(false);
 assert.deepEqual(background.events,['decode','suspend','resume','start']);
 console.log('Tonspur einmal dekodiert und gestartet. 40 Neustarts, Stummschaltung, Tabwechsel und spätes Dekodieren geprüft.');
})().catch(err=>{console.error(err);process.exitCode=1});
