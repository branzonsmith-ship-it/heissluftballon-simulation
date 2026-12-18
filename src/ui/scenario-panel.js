// Szenario-Auswahl, Erklärtext und aktuelle Aufgabe. Liest state.scenario / scenarioState.
(function (HB) {
  'use strict';
  const { ref, html } = HB.ui.dom;

  function createScenarioPanel(root, app) {
    const list = HB.scenarios.list();
    html(root, `
      <select data-ref="select" aria-label="Szenario wählen">
        ${list.map((s) => `<option value="${s.id}">${s.title}</option>`).join('')}
      </select>
      <p class="intro" data-ref="intro"></p>
      <p class="task" data-ref="task"></p>
      <p class="success" data-ref="success" hidden></p>
    `);
    ref(root, 'select').addEventListener('change', (e) => app.loadScenario(e.target.value));

    let shownId = null;
    function update(state) {
      const sc = state.scenario;
      if (sc.id !== shownId) {
        shownId = sc.id;
        ref(root, 'select').value = sc.id;
        ref(root, 'intro').textContent = sc.intro || '';
      }
      const st = state.scenarioState;
      ref(root, 'task').textContent = st.message || '';
      const ok = ref(root, 'success');
      ok.hidden = !st.success;
      ok.textContent = st.success || '';
    }
    return { update };
  }

  HB.ui.createScenarioPanel = createScenarioPanel;
})(globalThis.HB = globalThis.HB || {});
