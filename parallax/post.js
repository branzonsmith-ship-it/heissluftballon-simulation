// parallax/post.js – „frühes Digitalvideo“ als Nachbearbeitung. Eigenes Modul: die Szene weiß davon nichts.
//
//   const post = createPost(displayCanvas, { width: 640, height: 360, quality: 0.32 });
//   const scene = createScene(post.source, sceneJSON);     // die Szene zeichnet in post.source
//   scene.draw(); post.present();                          // jedes Bild
//
// Was passiert: Bild verkleinern → Überstrahlen (Bloom) → Zeilensprung-Kamm bei Bewegung → echte JPEG-Kompression
// im Browser (liefert die echten 8×8-Blöcke, Farbunterabtastung und das Klingeln an Kanten) → groß auf die Anzeige.
// Das Dekodieren läuft asynchron; steht noch ein Bild aus, wird das nächste einfach ausgelassen (wie ein Bildaussetzer).

export const POST_DEFAULTS = {
  enabled: true,
  width: 640, height: 360,   // innere Auflösung
  quality: 0.32,             // JPEG-Güte 0..1 – kleiner = mehr Blöcke
  generations: 1,            // mehrfach komprimieren = „oft kopiert“
  bloom: 0.35,               // Überstrahlen heller Flächen
  bloomBlur: 6,
  interlace: 0.5,            // Kamm aus dem vorigen Bild auf jeder zweiten Zeile (sichtbar nur bei Bewegung)
  chromaShift: 1.5,          // px, Farbe läuft seitlich aus
  smooth: true,              // weich hochskalieren (false = harte Pixel)
  vignette: 0.25,
};

export function createPost(display, options = {}) {
  const P = { ...POST_DEFAULTS, ...options };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const source = mk(display.width, display.height);
  const out = display.getContext('2d');
  let low = mk(P.width, P.height), prev = mk(P.width, P.height), tmp = mk(P.width, P.height), small = mk(P.width >> 2, P.height >> 2);
  let havePrev = false, busy = false, waiters = [];
  let comb = null;

  function sizeCheck() {
    if (low.width === P.width && low.height === P.height) return;
    low = mk(P.width, P.height); prev = mk(P.width, P.height); tmp = mk(P.width, P.height); small = mk(P.width >> 2, P.height >> 2);
    havePrev = false; comb = null;
  }

  function show(img) {
    out.imageSmoothingEnabled = !!P.smooth;
    out.globalCompositeOperation = 'source-over'; out.globalAlpha = 1;
    out.drawImage(img, 0, 0, display.width, display.height);
    if (P.chromaShift > 0) {             // Farbe leicht versetzt darüber: Farbsäume wie bei billigem Videosignal
      out.globalCompositeOperation = 'color'; out.globalAlpha = 0.6;
      out.drawImage(img, P.chromaShift * display.width / P.width, 0, display.width, display.height);
      out.globalCompositeOperation = 'source-over'; out.globalAlpha = 1;
    }
    if (P.vignette > 0) {
      const g = out.createRadialGradient(display.width / 2, display.height / 2, display.height * 0.45, display.width / 2, display.height / 2, display.width * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${P.vignette})`);
      out.fillStyle = g; out.fillRect(0, 0, display.width, display.height);
    }
  }

  function decode(url) { return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; }); }

  async function roundTrip() {
    busy = true;
    try {
      let img = null, canvas = low;
      for (let g = 0; g < Math.max(1, P.generations | 0); g++) {
        img = await decode(canvas.toDataURL('image/jpeg', P.quality));
        if (!img) break;
        if (g + 1 < P.generations) { const c = tmp.getContext('2d'); c.globalCompositeOperation = 'source-over'; c.drawImage(img, 1, 0); canvas = tmp; } // 1 px versetzt: Blöcke überlagern sich
      }
      if (img) show(img);
    } finally {
      busy = false; const w = waiters; waiters = []; w.forEach((f) => f());
    }
  }

  function present() {
    if (!P.enabled) { out.globalCompositeOperation = 'source-over'; out.drawImage(source, 0, 0, display.width, display.height); return; }
    if (busy) return;
    sizeCheck();
    const c = low.getContext('2d');
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.imageSmoothingQuality = 'high';
    c.drawImage(source, 0, 0, low.width, low.height);
    if (P.bloom > 0) {
      const s = small.getContext('2d');
      s.globalCompositeOperation = 'source-over';
      if ('filter' in s) s.filter = `blur(${(P.bloomBlur / 4).toFixed(1)}px) brightness(1.15) contrast(1.4)`;
      s.drawImage(low, 0, 0, small.width, small.height); s.filter = 'none';
      c.globalCompositeOperation = 'screen'; c.globalAlpha = P.bloom; c.drawImage(small, 0, 0, low.width, low.height);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    const p = prev.getContext('2d');
    if (P.interlace > 0 && havePrev) {
      if (!comb) { const m = mk(1, 2); const mx = m.getContext('2d'); mx.fillStyle = '#000'; mx.fillRect(0, 1, 1, 1); comb = c.createPattern(m, 'repeat'); }
      const t = tmp.getContext('2d');
      t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, tmp.width, tmp.height); t.drawImage(prev, 0, 0);
      t.globalCompositeOperation = 'destination-in'; t.fillStyle = comb; t.fillRect(0, 0, tmp.width, tmp.height);
      p.globalCompositeOperation = 'source-over'; p.drawImage(low, 0, 0);          // sauberes Bild merken, bevor der Kamm hineinkommt
      c.globalAlpha = P.interlace; c.drawImage(tmp, 0, 0); c.globalAlpha = 1;
    } else { p.globalCompositeOperation = 'source-over'; p.drawImage(low, 0, 0); }
    havePrev = true;
    roundTrip();
  }

  return {
    source, params: P, present,
    /** Erfüllt, sobald kein Bild mehr in der Kompression steckt (für Screenshots). */
    settle() { return busy ? new Promise((r) => waiters.push(r)) : Promise.resolve(); },
  };
}
