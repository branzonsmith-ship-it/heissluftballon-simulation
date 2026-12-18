// Vorher/nachher im echten Browser. TAKE=1..7, BEFORE=Git-Revision (Standard HEAD^).
// Die Uhr steuert nur die Bildfolge. Alle Aktionen gehen durch die normalen Tasten.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');
const assert = require('node:assert/strict');
const out = path.join(__dirname, '../dist');
const take = Number(process.env.TAKE);
const after = fs.readFileSync(path.join(out, 'd-albuquerque.html'), 'utf8');
const read = file => execFileSync('git', ['show', (process.env.BEFORE || 'HEAD^') + ':' + path.posix.normalize('prototypes/d-albuquerque/' + file)], { encoding: 'utf8', maxBuffer: 8e6 });
function previous() {
  return read('index.html').replace(/<script src="([^"]+)"><\/script>/g, (_, file) =>
    '<script>' + read(file).replace(/<\/script>/g, '<\\/script>') + '</script>');
}

const scenes = {
  1: { start: 0, seconds: 4, keys: [[400,'p'],[2000,'+Space'],[3000,'-Space']] },
  2: { start: 1200, seconds: 4, keys: [[0,'+Space'],[1000,'-Space'],[1600,'+Space'],[2240,'-Space'],[2940,'s'],[3700,'+ArrowDown'],[4120,'-ArrowDown']] },
  3: { start: 4400, seconds: 4, keys: [[0,'p'],[2000,'+Space'],[4500,'-Space']] },
  4: { start: 0, seconds: 4, keys: [[0,'a']], event: 'marker' },
  5: { start: 0, seconds: 4, keys: [[0,'a']], event: 'key' },
  6: { start: 0, seconds: 4, keys: [[400,'p'],[2500,'Space']] },
  7: { start: 0, seconds: 4, keys: [[400,'p'],[2000,'Space']] },
};
const files = [];
async function run(browser, html, label, test) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Identische Kulisse. Nur der Zufallsgenerator und die Bildschirmuhr sind festgesetzt.
  await page.clock.install({ time: new Date('2026-03-20T07:00:00Z') });
  await page.clock.pauseAt(new Date('2026-03-20T07:00:01Z'));
  const seed='let seed=71; Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);';
  if(take===7 && label==='nachher') {
    await page.addInitScript({content:seed});
    await page.goto(process.env.URL||'http://127.0.0.1:8000/');
    await page.evaluate(async()=>{ await import('./game/modules.mjs'); await HB.abq.online; });
    assert.ok(await page.evaluate(()=>HB.abq.createWindField(HB.abq.level.windProfile).real));
  } else {
    await page.setContent(html.replace('<head>', '<head><script>'+seed+'</script>'));
  }
  await page.clock.fastForward(20);
  const snap = async name => {
    await page.screenshot({path: path.join(out, name + '.jpg'), quality: 79});
  };
  if (label === 'nachher') await snap('start');
  let {start, seconds, keys, event} = test;
  if (event) {
    // Den Schnittpunkt in einem zweiten Lauf mit denselben Eingaben bestimmen.
    start = await page.evaluate(type => {
      const ab = HB.abq, S = ab.sim, g = S.create(ab.level, 7), ap = ab.autopilot.create();
      for (let i=0; i<7000; i++) {
        ab.autopilot.control(ap,g);
        S.frame(g,0.02);
        if (g.events.some(e=>e.type === type)) return Math.max(0,i*20-1600);
        g.events.length=0;
      }
      throw Error('Ereignis fehlt: ' + type);
    },event);
    await page.evaluate(stop => {
      const V=HB.abq.view, H=HB.abq.hud;
      const draw=V.draw, hud=H.draw, t=performance.now();
      V.draw=(...args)=>{if(performance.now()-t>stop) draw(...args);};
      H.draw=(...args)=>{if(performance.now()-t>stop) hud(...args);};
    },start-600);
  }
  console.log('Schnitt', label, start);
  if (take) await page.evaluate(txt => {
    const tag = document.createElement('span');
    tag.style.cssText = 'position:fixed;right:9px;bottom:5px;font:bold 12px monospace;letter-spacing:1px;color:white;background:#1a2030;padding:3px 8px;pointer-events:none;z-index:99';
    tag.textContent = txt.toUpperCase();
    document.body.appendChild(tag);
  },label);
  for (let t=0; t<start + seconds*1000; t+=20) {
    for (const [ms,key] of keys) if (ms === t) {
      if (key.startsWith('+')) await page.keyboard.down(key.slice(1));
      else if (key.startsWith('-')) await page.keyboard.up(key.slice(1));
      else await page.keyboard.press(key);
    }
    await page.clock.fastForward(20);
    if (t>=start && (t-start)%100===0 && take) {
      const buf = await page.screenshot({type:'jpeg', quality:87});
      if (label==='nachher' && t===start+(take===5?1900:1200)) fs.writeFileSync(path.join(out,'action.jpg'),buf);
      files.push(buf);
    }
  }
  if (label === 'nachher') {
    await snap('flug');
    await page.keyboard.press('r');
    await page.setViewportSize({width:390,height:844});
    await page.clock.runFor(120);
    await snap('mobil');
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME || undefined});
  try {
    if (take) await run(browser,previous(),'vorher',scenes[take]);
    await run(browser,after,'nachher',scenes[take] || scenes[1]);
    if (take) {
      const file = path.join(out, '0'+take+'.mp4');
      execFileSync(process.env.FFMPEG || 'ffmpeg', ['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','10','-vcodec','mjpeg','-i','-','-vf','scale=768:432','-an','-vcodec','libx264','-preset','medium','-crf','28','-pix_fmt','yuv420p','-movflags','+faststart',file], {input:Buffer.concat(files)});
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
