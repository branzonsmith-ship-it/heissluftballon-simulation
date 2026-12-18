// Tafeln und Erzähler: jede Tafel lässt sich laden, ist lösbar formuliert, der Erzähler liefert immer einen Satz.
// Start: node tests/lessons.test.js
const path = require('path');
const assert = require('assert');
const fs = require('fs');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
// Alles laden, was ohne DOM läuft – in der Reihenfolge von index.html
for (const src of [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1])) {
  if (/src\/(render|ui\/(controls|plate|dom)|main)/.test(src)) continue;
  require(path.join(root, src));
}
const HB = globalThis.HB;
const DT = 1 / 60;
let failed = 0;
const test = (name, fn) => { try { fn(); console.log('✓', name); } catch (e) { failed++; console.log('✗', name, '\n  ', e.message); } };

// Wie src/main.js loadLesson()
function load(L) {
  const s = HB.state.createState(JSON.parse(JSON.stringify(L.initial || {})));
  s.lesson = L; s.unlocked = JSON.parse(JSON.stringify(L.unlocks));
  if (L.mode === 'course') {
    const def = HB.courses.get(L.course);
    s.course = HB.courses.play.init(def);
    s.params.windLayers = def.wind; s.params.groundTemp = def.groundTemp; s.balloon.x = def.start.x;
    s.balloon.innerTemp = Math.max(s.balloon.innerTemp, s.params.groundTemp);
  }
  HB.physics.balloon.computeDerived(s, ground(s));
  return s;
}
const ground = (s) => (s.course ? HB.courses.play.supportAt(s.course.def, s.balloon.x) : 0);
function run(s, seconds, policy) {
  for (let i = 0; i < seconds / DT; i++) {
    if (policy) policy(s);
    HB.physics.balloon.step(s, DT, ground(s));
    s.lesson.update(s, s.events, s.lessonState, DT);
    s.events.length = 0;
    if (s.lessonState.done) return true;
    if (s.lessonState.failed) return false;
  }
  return false;
}

test('Zehn Tafeln mit eindeutigen ids', () => {
  const list = HB.lessons.list();
  assert.strictEqual(list.length, 10);
  assert.strictEqual(new Set(list.map((l) => l.id)).size, 10);
});

test('Jede Tafel lädt, hat Aufgabe und Einführung', () => {
  for (const L of HB.lessons.list()) {
    const s = load(L);
    L.update(s, [], s.lessonState, 0);
    assert.ok(L.intro && s.lessonState.task, L.id);
  }
});

test('Erzähler liefert in jeder Tafel und Lage einen Satz', () => {
  for (const L of HB.lessons.list()) {
    const s = load(L);
    for (const burner of [true, false]) {
      s.controls.burner = burner;
      for (let k = 0; k < 6; k++) {
        run(s, 15);
        const t = HB.ui.narrate(s);
        assert.ok(typeof t === 'string' && t.length > 20 && !/NaN|undefined/.test(t), `${L.id}: ${t}`);
      }
    }
  }
});

test('Tafel I ist allein mit der Flamme lösbar', () => {
  const s = load(HB.lessons.get('warme-luft'));
  assert.ok(run(s, 120, (st) => { st.controls.burner = true; }));
});

test('Tafel II ist mit einfacher Regelung lösbar', () => {
  const s = load(HB.lessons.get('schweben'));
  assert.ok(run(s, 400, (st) => { st.controls.burner = st.balloon.altitude < 190 && st.balloon.vy < 1.2; }));
});

test('Tafel III: mit Ventil und Flamme sanft landen', () => {
  const s = load(HB.lessons.get('landen'));
  assert.ok(run(s, 600, (st) => {
    const b = st.balloon;
    const target = b.altitude > 80 ? -2 : -0.6;
    st.controls.vent = b.vy > target + 0.5;
    st.controls.burner = b.vy < target - 0.3;
  }));
});

test('Tafel V ist bei 34 °C unlösbar, bei kühlem Wetter lösbar', () => {
  const hot = load(HB.lessons.get('wetter'));
  assert.ok(!run(hot, 300, (st) => { st.controls.burner = true; }));
  const cool = load(HB.lessons.get('wetter'));
  cool.params.groundTemp = 273.15 + 10;
  assert.ok(run(cool, 300, (st) => { st.controls.burner = true; }));
});

// Fliegt wie ein Mensch, der das Cockpit liest: Innentemperatur relativ zur Schwebe-Marke regeln.
// Plan aus dem Parcours (def.demo): bis x auf Höhe h, h < 0 = landen.
function demoFlight(L) {
  const s = load(L), def = s.course.def;
  const plan = (x) => def.demo.find(([until]) => x < until)[1];
  const ok = run(s, 2000, (st) => {
    const b = st.balloon, target = plan(b.x), eq = st.derived.equilibriumTemp;
    const wantVy = target < 0 ? (b.altitude > 25 ? -2.5 : -0.7) : Math.max(-2.5, Math.min(2, (target - b.altitude) / 8));
    const wantT = eq + 6 * (wantVy - b.vy);
    st.controls.burner = b.innerTemp < wantT;
    st.controls.vent = b.innerTemp > wantT + 6;
  });
  return { ok, s };
}

for (const L of HB.lessons.list().filter((l) => l.mode === 'course')) {
  test(`Parcours ${L.id}: Start frei, Ziel eben`, () => {
    const def = HB.courses.get(L.course), P = HB.courses.play;
    assert.strictEqual(P.hit(def, def.start.x, 0), null);
    for (let x = def.goal.from; x <= def.goal.to; x += 5) assert.strictEqual(P.groundAt(def, x), 0);
    assert.ok(def.medals && def.medals.length === 3 && def.medals[0] < def.medals[1], 'Medaillen-Schwellen');
  });
  test(`Parcours ${L.id}: mit dem Demo-Höhenplan lösbar, Gold möglich`, () => {
    const { ok, s } = demoFlight(L);
    const c = s.course;
    assert.ok(ok, `nicht geschafft: ${s.lessonState.failed || 'Zeit abgelaufen'} bei x=${Math.round(s.balloon.x)} m, h=${Math.round(s.balloon.altitude)} m`);
    console.log(`    Demo-Flug: ${c.finishTime.toFixed(0)} s, ${c.nearMisses.length}× knapp, Medaille ${c.medal || '–'}`);
    assert.ok(c.medal === 'Gold', `Demo-Flug sollte Gold holen (${c.score.toFixed(0)} s)`);
  });
}

test('Dorf: unter der Brücke ist Platz für den Ballon', () => {
  assert.strictEqual(HB.courses.play.hit(HB.courses.get('dorf'), 922, 8), null);
});

test('Knapp vorbei wird gezählt, Treffer nicht', () => {
  const def = HB.courses.get('dorf'), P = HB.courses.play;
  const cl = P.clearance(def, 520, 24 + 1);   // knapp über dem Schornstein (24 m)
  assert.ok(cl.d > 0 && cl.d < P.NEAR_MISS, `Abstand ${cl.d}`);
});

if (failed) { console.log(`\n${failed} Test(s) fehlgeschlagen`); process.exit(1); }
console.log('\nAlle Tests bestanden.');
