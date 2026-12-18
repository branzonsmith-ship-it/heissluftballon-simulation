// Tafel-Register und Fortschritt. Jede Tafel-Datei ruft HB.lessons.register({...}) auf.
// Aufbau einer Tafel: siehe CLAUDE.md → "Tafel hinzufügen".
(function (HB) {
  'use strict';
  const items = [];
  const STORAGE_KEY = 'hb-gemeistert';
  let mastered = load();

  function load() {
    try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')); } catch (e) { return new Set(); }
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...mastered])); } catch (e) { /* ohne Speicher geht es auch */ }
  }

  HB.lessons = {
    register(l) {
      if (!l.id || !l.title || !l.numeral) throw new Error('Tafel braucht id, numeral und title');
      items.push(l);
    },
    list() { return items.slice(); },
    get(id) { return items.find((l) => l.id === id); },
    index(id) { return items.findIndex((l) => l.id === id); },

    isMastered(id) { return mastered.has(id); },
    markMastered(id) { mastered.add(id); save(); },
    // Offen ist eine Tafel, wenn alle vorherigen gemeistert sind
    isOpen(id) {
      const i = items.findIndex((l) => l.id === id);
      return i >= 0 && items.slice(0, i).every((l) => mastered.has(l.id));
    },
    // Erste noch nicht gemeisterte Tafel, sonst die letzte
    current() { return items.find((l) => !mastered.has(l.id)) || items[items.length - 1]; },
    unlockAll() { items.forEach((l) => mastered.add(l.id)); save(); },
    resetProgress() { mastered = new Set(); save(); },
  };
})(globalThis.HB = globalThis.HB || {});
