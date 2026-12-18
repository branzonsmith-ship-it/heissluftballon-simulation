// Rahmen der Tafel: Titel, Tafel-Leiste (I–VII), Einführung, Aufgabe, Erzähler-Satz, Siegel bei Erfolg.
// Liest state; ruft app.loadLesson() für Navigation.
(function (HB) {
  'use strict';
  const { ref, html } = HB.ui.dom;

  function createPlate(root, app) {
    html(root, `
      <header class="plate-head plate-ui">
        <p class="plate-no" data-ref="no"></p>
        <h1 data-ref="title"></h1>
      </header>
      <nav class="plate-nav plate-ui" data-ref="nav" aria-label="Tafeln"></nav>
      <p class="intro" data-ref="intro"></p>
      <div class="task plate-ui" data-ref="task-box">
        <span data-ref="task"></span>
        <span class="warn" data-ref="warn"></span>
        <i class="progress"><b data-ref="bar"></b></i>
      </div>
      <figure class="caption">
        <figcaption><span class="fig">Fig. 1.</span> <span data-ref="caption"></span></figcaption>
      </figure>
      <div class="seal fail plate-ui" data-ref="fail" hidden>
        <p class="seal-title">Fehlgeschlagen.</p>
        <p data-ref="fail-text"></p>
        <button type="button" data-ref="retry">Noch einmal (Leertaste)</button>
      </div>
      <div class="seal plate-ui" data-ref="seal" hidden>
        <div class="seal-mark" aria-hidden="true">✶</div>
        <p class="seal-title">Gemeistert.</p>
        <p data-ref="lesson"></p>
        <button type="button" data-ref="next">Nächste Tafel</button>
        <button type="button" class="quiet" data-ref="stay">Weiter üben</button>
      </div>
    `);
    const nav = ref(root, 'nav');
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-id]');
      if (b && !b.disabled) app.loadLesson(b.dataset.id);
    });
    ref(root, 'next').addEventListener('click', () => {
      const list = HB.lessons.list();
      const i = HB.lessons.index(app.getState().lesson.id);
      if (list[i + 1]) app.loadLesson(list[i + 1].id);
    });
    ref(root, 'retry').addEventListener('click', () => app.reset());
    let dismissed = false;
    ref(root, 'stay').addEventListener('click', () => { dismissed = true; ref(root, 'seal').hidden = true; });

    let shownId = null, introTimer = 0, navSig = '';
    function update(state, dt) {
      const L = state.lesson, st = state.lessonState;
      if (L.id !== shownId) {
        shownId = L.id; dismissed = false; introTimer = 0;
        ref(root, 'no').textContent = `Tafel ${L.numeral}.`;
        ref(root, 'title').textContent = L.title;
        root.querySelector('.seal-mark').className = 'seal-mark';
        ref(root, 'intro').textContent = L.intro;
        root.classList.remove('intro-done');
      }
      // Einführung langsam ein- und wieder ausblenden, dann erscheint die Aufgabe
      introTimer += dt;
      root.classList.toggle('intro-done', introTimer > 6 || state.time > 4);

      const sig = HB.lessons.list().map((l) => `${l.id}:${HB.lessons.isOpen(l.id)}:${HB.lessons.isMastered(l.id)}`).join() + L.id;
      if (sig !== navSig) {
        navSig = sig;
        nav.innerHTML = HB.lessons.list().map((l) => {
          const open = HB.lessons.isOpen(l.id), done = HB.lessons.isMastered(l.id);
          return `<button type="button" data-id="${l.id}" ${open ? '' : 'disabled'} class="${l.id === L.id ? 'current' : ''} ${done ? 'done' : ''}"
            title="${open ? l.title : 'Noch verschlossen'}">${l.numeral}</button>`;
        }).join('');
      }

      ref(root, 'task').textContent = st.task || '';
      ref(root, 'warn').textContent = st.warn || '';
      const bar = ref(root, 'bar');
      bar.parentElement.hidden = st.progress == null;
      if (st.progress != null) bar.style.width = `${Math.round(st.progress * 100)}%`;
      ref(root, 'caption').textContent = HB.ui.narrate(state);

      const fail = ref(root, 'fail');
      fail.hidden = !st.failed;
      if (st.failed) ref(root, 'fail-text').textContent = st.failed;

      const seal = ref(root, 'seal');
      if (st.done && !dismissed) {
        if (seal.hidden) {
          seal.hidden = false;
          const mark = seal.querySelector('.seal-mark');
          mark.textContent = st.medal || (state.course ? 'Gelandet' : '✶');
          mark.className = 'seal-mark' + (st.medal ? ' medal medal-' + st.medal.toLowerCase() : '');
          ref(root, 'lesson').textContent = st.lesson || '';
          const last = HB.lessons.index(L.id) === HB.lessons.list().length - 1;
          ref(root, 'next').hidden = last;
        }
      } else if (!st.done) seal.hidden = true;
    }
    return { update };
  }

  HB.ui.createPlate = createPlate;
})(globalThis.HB = globalThis.HB || {});
