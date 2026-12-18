// Flugpläne für den Autopiloten (je Strecke). Schritt: {alt, x, dir} fliege auf Höhe alt bis x erreicht;
// {land: true, stop: n} lande bis Halt n erledigt; {alt, drop: x, dir, stop: n} Paket ab x abwerfen.
module.exports = {
  wiese: [
    { alt: 60, drop: 405, dir: 1, stop: 0 },
    { alt: 40, x: 700, dir: 1 },
    { land: true, stop: 1 },
  ],
  zurueck: [
    { alt: 65, x: 450, dir: 1 },
    { land: true, stop: 0 },
    { alt: 130, x: 130, dir: -1 },
    { land: true, stop: 1 },
  ],
  daecher: [
    { alt: 12, x: 105, dir: 1 },
    { land: true, stop: 0 },
    { alt: 55, drop: 340, dir: 1, stop: 1 },
    { alt: 60, drop: 750, dir: 1, stop: 2 },
    { alt: 40, x: 950, dir: 1 },
    { land: true, stop: 3 },
  ],
  fluss: [
    { alt: 80, x: 270, dir: 1 },
    { land: true, stop: 0 },
    { alt: 140, x: 790, dir: 1 },
    { land: true, stop: 1 },
    { alt: 140, x: 1140, dir: 1 },
    { land: true, stop: 2 },
  ],
  sturm: [
    { alt: 60, x: 300, dir: 1 },
    { land: true, stop: 0 },
    { alt: 120, drop: 640, dir: 1, stop: 1 },
    { alt: 120, x: 880, dir: 1 },
    { land: true, stop: 2 },
    { alt: 130, x: 1250, dir: 1 },
    { land: true, stop: 3 },
  ],
};
