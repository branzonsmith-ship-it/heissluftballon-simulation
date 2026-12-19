// Dev-only. Read the opening study as it stands. No input, rendering or game rules are changed.
// Run with Node 24 from the repository root. Coordinates are metres left of the launch site.
const start = require('../opening/pass/model.cjs');
require('../opening/pass/view.js');

const screens = [[1280, 800], [390, 844]];
const candidate = {near: 14, far: 22};
const round = v => +v.toFixed(2);
const launch = () => {
  const p = start();
  p.press('heat');
  return p;
};
const flight = launch();
console.log('After one pulse. Upward travel from frame zero in CSS pixels, instrument hidden.');
const movement = [];
for (const seconds of [0, 2.05, 3, 5, 8, 10, 14, 27]) {
  flight.advance(seconds - flight.read().time);
  const f = flight.read();
  const row = {seconds, metres: +f.h.toFixed(3)};
  for (const [width, height] of screens) {
    const m = passFrame(width, height, f);
    row[width + 'x' + height] = round((f.h - m.eye) * m.k);
  }
  movement.push(row);
}
console.table(movement);

function trial(ventAt) {
  const p = launch();
  if (ventAt !== null) {
    p.advance(ventAt);
    p.press('vent');
  }
  p.advance(90);
  const trace = p.lastFlight();
  if (!trace) return {ventAt, inside: false};
  const apex = trace.points.reduce((a, b) => a.h > b.h ? a : b);
  const distance = -trace.points.at(-1).x;
  return {ventAt, apexAt: round(apex.t), peak: round(apex.h), touchdown: round(trace.duration),
    distance: round(distance), inside: distance >= candidate.near && distance <= candidate.far};
}
console.log('Proposed landing strip only. One launch pulse, at most one vent tap. Peak time sampled from replay.');
console.table([null, 4, 8, 10, 12, 14, 20, 26].map(trial));
const successful = Array.from({length: 80}, (_, i) => trial(i / 2)).filter(t => t.inside);
console.log('Successful vent times tested at half-second intervals', successful.map(t => t.ventAt));
console.log('Feasibility only. Build 12 has no landing strip or challenge detection.');
