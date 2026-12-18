// Klang mit WebAudio, ohne Dateien. Brenner = gefiltertes Rauschen.
(function (HB) {
  'use strict';
  const T = HB.abq.tuning.sound;
  let rumble, burning = false, ac = null, master, noise, burnGain, ventGain, planeOsc, planeGain;
  function noiseBuffer() {
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function loopNoise(filterType, freq, q) {
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q || 0.7;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(master); src.start();
    return g;
  }
  const sounds = new Set();
  function track(source) {
    sounds.add(source);
    source.onended=()=>sounds.delete(source);
  }
  const A = {
    start() {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      ac = new C(); master = ac.createGain(); master.gain.value = T.volume; master.connect(ac.destination);
      noise = noiseBuffer();
      burnGain = loopNoise('lowpass', T.burnerHz, T.burnerQ);
      rumble = loopNoise('bandpass', T.lowHz, T.lowQ);
      ventGain = loopNoise('highpass', T.ventHz, T.ventQ);
      planeOsc = ac.createOscillator(); planeOsc.type = 'sawtooth'; planeOsc.frequency.value = 85;
      const pf = ac.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 400;
      planeGain = ac.createGain(); planeGain.gain.value = 0;
      planeOsc.connect(pf).connect(planeGain).connect(master); planeOsc.start();
    },
    loops(burn, vent, plane) {
      if (!ac) return;
      const t = ac.currentTime;
      if (burn && !burning) A.blip('fire');
      burning = burn;
      const ramp = burn ? T.attack : T.release;
      burnGain.gain.setTargetAtTime(burn ? T.roar*(1-T.roughness+T.roughness*Math.sin(t*T.flutter)) : 0, t, ramp);
      rumble.gain.setTargetAtTime(burn ? T.low : 0, t, ramp);
      ventGain.gain.setTargetAtTime(vent ? T.hiss : 0, t, ramp);
      planeGain.gain.setTargetAtTime(plane*T.air, t, T.planeRamp);
      planeOsc.frequency.setTargetAtTime(T.planeLow + plane*T.planeRise, t, T.planeRamp);
    },
    reset() {
      if(!ac)return;
      // Auch bereits geplante Noten der alten Runde verstummen beim Neustart.
      for(const src of sounds) src.stop();
      sounds.clear();
      A.loops(false,false,0);
    },
    blip(kind) {
      if (!ac) return;
      const t = ac.currentTime;
      const tone = (f0, f1, dur, type, vol, delay) => {
        const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine';
        o.frequency.setValueAtTime(f0, t + (delay || 0)); o.frequency.exponentialRampToValueAtTime(f1, t + (delay || 0) + dur);
        g.gain.setValueAtTime(vol || 0.2, t + (delay || 0)); g.gain.exponentialRampToValueAtTime(0.001, t + (delay || 0) + dur);
        track(o); o.connect(g).connect(master); o.start(t + (delay || 0)); o.stop(t + (delay || 0) + dur + 0.05);
      };
      const burst = (freq, dur, vol, type) => {
        const s = ac.createBufferSource(); s.buffer = noise;
        const f = ac.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq;
        const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        track(s); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.05);
      };
      if (kind === 'north' || kind === 'south') {
        const notes = kind === 'north' ? T.notes : [...T.notes].reverse();
        notes.forEach((f,i)=>tone(f,f,T.shiftTime,'sine',T.shift,i*T.shiftGap));
      }
      if (kind === 'cue') {
        T.cueNotes.forEach((f,i)=>tone(f,f,T.cueTime*(1+0.6*i),'sine',T.cue,i*T.cueGap));
      }
      if (kind === 'fire') {
        burst(T.fireNoise,T.ignitionTime,T.ignition);
        tone(...T.pitch,T.ignitionTime,'sine',T.ignition);
      }
      if(T.noise[kind])burst(...T.noise[kind]);
      for(const note of T.tones[kind] || [])tone(...note);
      if(kind==='beat') {
        tone(115,48,T.beatLength,'sine',T.beat);
        tone(96,54,T.beatLength,'sine',T.beat*0.68,T.beatLength);
      }
      if(kind==='birds')for(let i=0;i<T.flock;i++)
        tone(2400+Math.random()*800,3000,0.08,'sine',T.chirp,i*0.07);
      // Ein Dreiklang, der bei jedem Stempel weiter aufsteigt.
      T.bells[kind]?.forEach((f,i)=>{
        tone(f,f,T.bellTail,'triangle',T.bellGain,i*T.bellGap);
        tone(f*2,f*2,T.bellTail*0.5,'sine',T.bellGain*T.harmonic,i*T.bellGap);
      });
    },
  };
  HB.abq.audio = A;
})(globalThis.HB = globalThis.HB || {});
