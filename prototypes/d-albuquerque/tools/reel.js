// Kurzer Mitschnitt mit dem WebAudio-Mix des Spiels. Zuerst tools/bundle.js aufrufen.
// Playwright bestimmt nur Eingaben, Uhr und Schnitt. Die Physik und die Anzeige laufen durch.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const out=path.resolve(__dirname,'../dist');
const fps=25, hz=32000;
const cuts=[[0,3.44],[16.36,20.36],[26.8,28.28],[39.64,41.08],[59.48,61.52],[66.96,70.52]]
  .map(pair=>pair.map(t=>Math.round(t*fps)));
const presses=new Map([[0,'p'],[1,'Space'],[17.08,'m'],[19.6,'Space'],[40.08,'ArrowDown'],[54.88,'Space']]
  .map(([t,key])=>[Math.round(t*fps),key]));
async function shoot(browser) {
  const page=await browser.newPage({viewport:{width:960,height:540}});
  const errors=[],frames=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.clock.install({time:new Date('2026-03-20T07:00:00Z')});
  await page.clock.pauseAt(new Date('2026-03-20T07:00:01Z'));
  // Die Audiouhr steht normalerweise nicht unter Playwright-Kontrolle. Alle Knoten
  // werden deshalb auf einer einzigen, an die Bildzeit gekoppelten Tonspur geplant.
  await page.addInitScript(rate=>{
    let seed=187;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    window.AudioContext=class extends OfflineAudioContext {
      constructor() {
        super(1,rate*72,rate);
        const start=performance.now();
        Object.defineProperty(this,'currentTime',{get:()=>(performance.now()-start)/1000});
        window.mix=this;
      }
      async resume() {}
    };
  },hz);
  await page.goto(pathToFileURL(path.join(out,'d-albuquerque.html')).href);
  for(let n=0;n<cuts.at(-1)[1];n++) {
    if(presses.has(n))await page.keyboard.press(presses.get(n));
    await page.clock.fastForward(1000/fps);
    if(cuts.some(([a,b])=>n>=a && n<b))frames.push(await page.screenshot({type:'jpeg',quality:90}));
  }
  assert.deepEqual(errors,[]);
  assert.equal(((await page.locator('#result').innerText()).match(/★/g)||[]).length,3);
  const buffer=await page.evaluate(async({cuts,hz,fps})=>{
    const rendered=await window.mix.startRendering();
    const mix=rendered.getChannelData(0), pieces=[];
    let peak=0;
    for(const [a,b] of cuts) {
      const samples=mix.subarray(a*hz/fps,b*hz/fps);
      let energy=0;
      const pcm=new Int16Array(samples.length);
      for(let j=0;j<samples.length;j++) {
        const sample=samples[j]*Math.min(1,j/320,(samples.length-1-j)/320);
        peak=Math.max(peak,Math.abs(sample)); energy+=sample*sample;
        pcm[j]=Math.round(32767*Math.max(-1,Math.min(1,sample)));
      }
      const bytes=new Uint8Array(pcm.buffer);
      let data='';
      for(let j=0;j<bytes.length;j+=8192)data+=String.fromCharCode(...bytes.subarray(j,j+8192));
      pieces.push({data:btoa(data),rms:Math.sqrt(energy/samples.length)});
    }
    return {peak,pieces};
  },{cuts,hz,fps});
  console.log('Tonpegel',buffer.peak,buffer.pieces.map(p=>p.rms.toFixed(5)).join(' '));
  assert.ok(buffer.peak>0 && buffer.peak<1);
  assert.ok(buffer.pieces.every(p=>p.rms>0.0001));
  const wav=path.join(out,'mix.pcm'),movie=path.join(out,'Albuquerque.mp4');
  fs.writeFileSync(wav,Buffer.concat(buffer.pieces.map(p=>Buffer.from(p.data,'base64'))));
  try {
    execFileSync(process.env.FFMPEG||'ffmpeg',[
      '-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
      '-vcodec','mjpeg','-i','-','-f','s16le','-ar',String(hz),'-ac','1','-i',wav,
      '-vf','scale=768:432','-c:v','libx264','-preset','slow','-crf','28','-maxrate','275k',
      '-bufsize','300k','-pix_fmt','yuv420p','-c:a','aac','-b:a','48k','-movflags','+faststart',movie,
    ],{input:Buffer.concat(frames)});
  } finally {fs.unlinkSync(wav);}
  console.log('Film',frames.length,'Bilder',frames.length/fps,'s',fs.statSync(movie).size,'Bytes');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
  try {await shoot(browser);}
  finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
