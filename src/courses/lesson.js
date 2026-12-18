// Baut aus einem Parcours eine Tafel: Aufgabe, Hinweise, Absturz-Spruch, Zeit, Medaille.
// Eine Parcours-Tafel ist dann nur noch: HB.lessons.register(HB.courses.lesson({ id, numeral, title, course, intro })).
(function (HB) {
  'use strict';
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function lesson(o) {
    const def = HB.courses.get(o.course);
    if (!def) throw new Error(`Parcours ${o.course} fehlt`);
    return {
      id: o.id, numeral: o.numeral, title: o.title, intro: o.intro,
      mode: 'course', course: o.course,
      unlocks: { controls: ['burner', 'vent', 'time'], params: [], figures: ['cockpit'] },
      // Zeitraffer: Ein echter Ballon ist langsam. Die Physik bleibt dieselbe, nur die Uhr läuft schneller.
      initial: { balloon: { innerTemp: 273.15 + 70 }, controls: { timeScale: def.timeScale || 5 } },
      update(state, events, st) {
        const P = HB.courses.play, c = state.course, b = state.balloon;
        P.update(state, events);
        st.progress = Math.max(0, Math.min(1, (b.x - def.start.x) / (def.goal.from - def.start.x)));
        st.warn = '';
        if (c.won && !st.done) {
          st.done = true;
          const n = c.nearMisses.length;
          st.medal = c.medal;
          st.record = HB.lessons.recordFinish ? HB.lessons.recordFinish(o.id, c.score, c.medal) : false;
          st.lesson = `Fahrtzeit ${clock(c.finishTime)}` +
            (n ? `, ${n}× knapp vorbei (−${n * P.NEAR_BONUS} s), Wertung ${clock(c.score)}` : '') +
            (st.record ? '. Neue Bestzeit!' : '.') +
            (c.medal ? '' : ` Für Bronze: unter ${clock(def.medals[2])}.`);
        }
        if (c.won) return;
        if (c.crashed) {
          const attempts = HB.lessons.stats ? HB.lessons.stats(o.id).attempts : 0;
          st.failed = `${P.quip(c.crashKey, attempts)} ${c.crashReason}`;
          st.task = 'Leertaste oder R: sofort noch einmal.';
          return;
        }
        const ahead = P.ahead(def, b.x, Math.sign(state.derived.wind) || 1, b.altitude);
        const toGoal = def.goal.from - b.x;
        const soft = String(def.goal.maxSpeed).replace('.', ',');
        if (toGoal < 120 && toGoal > -80) st.task = `Das Zielfeld! Sanft aufsetzen – langsamer als ${soft} m/s.`;
        else if (ahead && ahead.dist < 120) st.task = ahead.bottom > 5
          ? `Voraus: ${ahead.name} – darüber oder darunter durch?`
          : `Voraus: ${ahead.name}, ${Math.round(ahead.top)} m hoch.`;
        else st.task = `Noch ${Math.max(0, Math.round(toGoal))} m bis zum Zielfeld.`;
      },
    };
  }

  HB.courses.lesson = lesson;
  HB.courses.clock = clock;
})(globalThis.HB = globalThis.HB || {});
