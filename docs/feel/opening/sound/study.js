// Hörskizze fürs Storyboard. Einmal berechnen, dann beim Vor- und Zurücksetzen
// immer exakt denselben Ausschnitt spielen. Keine Verbindung zur Flugsteuerung.
(function (root) {
  'use strict';
  const rate = 24000, duration = 30, fade = 0.018;
  const tau = 2 * Math.PI;
  const ramp = x => Math.max(0, Math.min(1, x));
  const windowed = (t, end, a, r) => ramp(t / a) * ramp((end - t) / r);

  function render(context) {
    const tape = context.createBuffer(2, duration * rate, rate);
    const left = tape.getChannelData(0), right = tape.getChannelData(1);
    let seed = 8145;
    const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    // Zwei unterschiedlich schnelle Filter auf derselben Luftbewegung.
    function air(low, high) {
      const a = 1 - Math.exp(-tau * low / rate), b = 1 - Math.exp(-tau * high / rate);
      let slow = 0, fast = 0;
      return () => {
        const sample = random() + random() - 1;
        slow += a * (sample - slow);
        fast += b * (sample - fast);
        return fast - slow;
      };
    }
    function layer(start, end, from, to, sample) {
      const length = end - start, count = Math.round(length * rate);
      for (let n = 0, i = Math.round(start * rate); n < count; n++, i++) {
        const u = n / count, p = from + (to - from) * u;
        const v = sample(n / rate, length, u);
        left[i] += v * Math.sqrt((1 - p) / 2);
        right[i] += v * Math.sqrt((1 + p) / 2);
      }
    }
    function rustle(start, end, pan, low, high, gain, attack) {
      const noise = air(low, high);
      layer(start, end, pan, pan, (t, d) => gain * noise() * windowed(t, d, attack, d * 0.75));
    }

    // Reifen linkswärts, dann Stille. Ein loser Ring im Heck schlägt zu spät an.
    const tyre = air(120, 1150), motor = air(40, 260);
    let phase = 0;
    layer(0, 6, 0.68, 0.08, (t, d) => {
      const v = ramp((6 - t) / 2.4);
      phase += tau * (45 + 27 * v) / rate;
      return windowed(t, d, 1.6, 0.72) * (0.65 + t * 0.1) *
        (0.11 * motor() + 0.013 * Math.sin(phase) + 0.058 * tyre() * v);
    });
    for (let i = 0; i < 53; i++) {
      const t = 0.22 + random() * 5.4;
      rustle(t, t + 0.032 + random() * 0.12, 0.68 - t * 0.1, 960, 4010, random() * 0.045, 0.005);
    }
    rustle(5.76, 5.99, 0.11, 60, 470, 0.34, 0.028);
    rustle(6.43, 6.50, 0.14, 640, 4270, 0.18, 0.002);
    layer(6.43, 6.72, 0.14, 0.14, t => 0.044 * ramp(t / 0.002) * Math.exp(-23 * t) *
      (Math.sin(tau * 1180 * t) + 0.54 * Math.sin(tau * 2610 * t)));

    // Korb setzt auf, die Hülle rollt über den Boden.
    rustle(7.16, 7.52, -0.07, 45, 296, 0.62, 0.013);
    rustle(7.20, 7.33, -0.07, 395, 2476, 0.11, 0.014);
    rustle(8.13, 9.24, -0.12, 320, 2800, 0.082, 0.21);
    rustle(8.67, 9.83, -0.32, 510, 3190, 0.064, 0.13);

    // Fester Motor im Raum, Schlagen der Stoffbahnen weiter links.
    const fan = air(116, 1280);
    let blades = 0;
    layer(10, 16, 0.12, 0.12, (t, d) => {
      const speed = windowed(t, d, 1.1, 0.94);
      blades += tau * (54 + 49 * speed) / rate;
      return speed * (0.118 * fan() * (1 + 0.17 * Math.sin(blades)) + 0.014 * Math.sin(blades));
    });
    rustle(11.45, 11.83, -0.21, 86, 1640, 0.158, 0.044);
    rustle(13.71, 14.48, -0.36, 100, 1340, 0.15, 0.084);

    // Flamme endet bei 21 s. Der Korb löst sich erst in der anschließenden Pause.
    const core = air(42, 320), jet = air(260, 2280), flutter = air(3, 21);
    rustle(16, 16.09, 0, 840, 4100, 0.17, 0.004);
    layer(16.03, 21, 0, -0.04, (t, d) =>
      windowed(t, d, 0.13, 0.11) * (1 + 5.4 * flutter()) * (0.81 * core() + 0.149 * jet()));

    // Nur ein kurzes Reiben am Korbrand. Kein an die Steigrate gekoppelter Ton.
    rustle(24.26, 24.63, -0.11, 152, 1080, 0.073, 0.054);
    rustle(24.48, 24.82, -0.13, 270, 1720, 0.047, 0.046);
    rustle(24.04, 30, 0.48, 95, 550, 0.042, 1.4);
    rustle(25.05, 29.84, -0.48, 130, 760, 0.039, 1.1);
    return tape;
  }

  function create() {
    let context, tape, current;
    function stop() {
      if (!current) return;
      const { source, gain, start } = current;
      current = null;
      const now = context.currentTime;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(ramp((now - start) / fade), now);
      gain.linearRampToValueAtTime(0, now + fade);
      source.stop(now + fade);
    }
    function play(t = 0) {
      stop();
      const Audio = root.AudioContext || root.webkitAudioContext;
      if (!Audio || !Number.isFinite(t) || t >= duration) return;
      context ||= new Audio();
      if (context.state !== 'running') context.resume().catch(() => {});
      tape ||= render(context);
      const source = context.createBufferSource(), bus = context.createGain();
      const start = context.currentTime, gain = bus.gain;
      source.buffer = tape;
      source.connect(bus).connect(context.destination);
      gain.setValueAtTime(0, start);
      gain.linearRampToValueAtTime(1, start + fade);
      current = { source, gain, start };
      source.onended = () => {
        if (current?.source === source) current = null;
        source.disconnect();
        bus.disconnect();
      };
      source.start(start, Math.max(0, t));
    }
    return { play, stop };
  }
  root.FieldSound = { create };
})(globalThis);
