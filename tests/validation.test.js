// Validierung des Physikmodells gegen reale Hersteller-, Handbuch- und Literaturdaten.
// Läuft eigenständig (node tests/validation.test.js) und wird von tests/physics.test.js eingebunden.
const path = require('path');
const assert = require('assert');

function ensureLoaded() {
  if (!globalThis.HB || !globalThis.HB.physics || !globalThis.HB.physics.balloon) {
    for (const f of ['state', 'physics/constants', 'physics/atmosphere', 'physics/balloon']) {
      require(path.join(__dirname, '..', 'src', f + '.js'));
    }
  }
  return globalThis.HB;
}

function registerValidationTests(test) {
  const HB = ensureLoaded();
  const C = HB.physics.constants;
  const A = HB.physics.atmosphere;
  const { step, computeDerived } = HB.physics.balloon;
  const DT = 1 / 60;
  const run = (s, seconds) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      step(s, DT);
      s.events.length = 0;
    }
  };

  // Quelle: Cameron Z-90 (2549 m³) / Z-105 (2974 m³), Kubíček BB26Z (2600 m³, MLW 340 kg) / BB30Z (3000 m³, MLW 410 kg),
  // Ultramagic M-90 (2550 m³) / M-105 (2970 m³). Typischer 3–4-Personen-Ballon (FAI AX-8): ~2550–3000 m³, Leermasse ~310–410 kg.
  test('Validierung: Hüllenvolumen & Leermasse eines 3–4-Personen-Ballons (AX-8)', () => {
    const s = HB.state.createState();
    assert.ok(s.params.volume >= 2500 && s.params.volume <= 3100, `volume=${s.params.volume} m³`);
    assert.ok(s.params.emptyMass >= 310 && s.params.emptyMass <= 420, `emptyMass=${s.params.emptyMass} kg`);
  });

  // Quelle: Ultramagic MK-21 (2,8 Mio. kcal/h = 3,26 MW bei 6 bar), Cameron Shadow Single Main (12 Mio. BTU/h = 3,52 MW bei 6,9 bar),
  // Lladó-Gambín (2016, UC Irvine: ~2,5–3,0 MW effektiv → +1,0 K/s Heizrate). Toleranz ±20 % um 3,0 MW bzw. 1,0 K/s.
  test('Validierung: Brennerleistung & Heizrate (ca. 3 MW effektiv → ≈ 1 K/s)', () => {
    assert.ok(C.BURNER_POWER >= 2.4e6 && C.BURNER_POWER <= 3.6e6, `BURNER_POWER=${C.BURNER_POWER} W`);
    const s = HB.state.createState({ balloon: { innerTemp: 273.15 + 75 } });
    computeDerived(s);
    const heatRate = C.BURNER_POWER / (s.derived.innerAirMass * C.CP_AIR);
    assert.ok(heatRate >= 0.8 && heatRate <= 1.2, `heatRate=${heatRate.toFixed(2)} K/s`);
  });

  // Quelle: Flughandbücher (Schwebetemp. 75–100 °C bei 3–4 Pers.), FAA-H-8083-11B (250 °F ≈ 121 °C max.),
  // EASA TCDS BA.013 (Cameron) & BA.014 (Ultramagic): max. Dauer-Hüllentemperatur 120–121 °C.
  test('Validierung: Schwebetemperatur (3–4 Pers., 15 °C) & zulässige Höchsttemperatur (120 °C)', () => {
    const s3 = HB.state.createState({ params: { passengers: 3 } });
    const s4 = HB.state.createState({ params: { passengers: 4 } });
    computeDerived(s3);
    computeDerived(s4);
    const t3 = s3.derived.equilibriumTemp - 273.15;
    const t4 = s4.derived.equilibriumTemp - 273.15;
    const tMax = C.MAX_INNER_TEMP - 273.15;
    assert.ok(t3 >= 70 && t3 <= 90, `T_eq(3 Pers)=${t3.toFixed(1)} °C`);
    assert.ok(t4 >= 75 && t4 <= 100, `T_eq(4 Pers)=${t4.toFixed(1)} °C`);
    assert.ok(tMax >= 118 && tMax <= 122, `MAX_INNER_TEMP=${tMax.toFixed(1)} °C`);
  });

  // Quelle: Lladó-Gambín (2016, UC Irvine: 300–600 kW Verlust, −0,10 bis −0,25 K/s Abkühlung, 10–28 % Tastverhältnis),
  // FAA-H-8083-11B Kap. 7 (4 s Brennen alle 25–40 s → 10–16 % Tastverhältnis), Praxis-Gasverbrauch 25–45 kg/h Propan (LHV 46,4 MJ/kg, η ≈ 80 %).
  test('Validierung: Wärmeverlust, Abkühlrate, Tastverhältnis & Propanverbrauch im Schwebeflug', () => {
    for (const pax of [3, 4]) {
      const s = HB.state.createState({ params: { passengers: pax } });
      computeDerived(s);
      const tEq = s.derived.equilibriumTemp;
      s.balloon.innerTemp = tEq;
      computeDerived(s);
      const coolRate = C.ENVELOPE_LOSS * (tEq - s.derived.outsideTemp);
      const pLoss = s.derived.innerAirMass * C.CP_AIR * coolRate;
      const duty = pLoss / C.BURNER_POWER;
      const propaneKgPerH = (pLoss / 0.8) * 3600 / 46.4e6;
      assert.ok(pLoss >= 300e3 && pLoss <= 600e3, `${pax} Pers: P_loss=${(pLoss / 1e3).toFixed(0)} kW`);
      assert.ok(coolRate >= 0.10 && coolRate <= 0.25, `${pax} Pers: coolRate=${coolRate.toFixed(3)} K/s`);
      assert.ok(duty >= 0.10 && duty <= 0.22, `${pax} Pers: duty=${(duty * 100).toFixed(1)} %`);
      assert.ok(propaneKgPerH >= 25 && propaneKgPerH <= 45, `${pax} Pers: propane=${propaneKgPerH.toFixed(1)} kg/h`);
    }
  });

  // Quelle: Betriebspraxis / Lladó-Gambín (+1 K/s → 50–90 s vom Aufrichten bei 15 °C bis Abheben);
  // Spielvorgabe Tafel I (50 °C Start, timeScale 2× → 15 m Höhe in 20–40 s Echtzeit).
  test('Validierung: Aufheizzeit vom Kaltstart bis Abheben & Tafel-I-Spielzeit (20–40 s)', () => {
    const cold = HB.state.createState();
    cold.controls.burner = true;
    let liftoffTime = null;
    for (let i = 0; i < 120 / DT; i++) {
      step(cold, DT);
      cold.events.length = 0;
      if (cold.balloon.altitude > 0.05) { liftoffTime = cold.time; break; }
    }
    assert.ok(liftoffTime !== null && liftoffTime >= 50 && liftoffTime <= 90, `Kaltstart=${liftoffTime} s`);

    const t1 = HB.state.createState({ balloon: { innerTemp: 273.15 + 50 }, controls: { burner: true, timeScale: 2 } });
    let realDone = null;
    for (let i = 0; i < 120 / DT; i++) {
      step(t1, DT);
      t1.events.length = 0;
      if (t1.balloon.altitude > 15) { realDone = t1.time / t1.controls.timeScale; break; }
    }
    assert.ok(realDone !== null && realDone >= 20 && realDone <= 40, `Tafel I Echtzeit=${realDone} s`);
  });

  // Quelle: FAA-H-8083-11B & Flughandbücher (normales Steigen/Sinken 1–3 m/s; Betriebsgrenze 800–1000 fpm ≈ 4–5 m/s).
  // Geprüft: 15-s-Brennerstoß, Dauerheizen bis 120 °C (4 Pers.), 10-s-Ventilzug und 30-s-Ventilzug (Toleranz ±20 % um 5 m/s).
  test('Validierung: Steig- und Sinkraten im Normal- und Grenzbereich', () => {
    const climb15 = HB.state.createState({ balloon: { altitude: 500, innerTemp: 273.15 + 75 } });
    let maxClimb15 = 0;
    for (let i = 0; i < 45 / DT; i++) {
      climb15.controls.burner = i < 15 / DT;
      step(climb15, DT); climb15.events.length = 0;
      if (climb15.balloon.vy > maxClimb15) maxClimb15 = climb15.balloon.vy;
    }
    assert.ok(maxClimb15 >= 2.0 && maxClimb15 <= 4.0, `15-s-Brennerstoß=${maxClimb15.toFixed(2)} m/s`);

    const climbMax = HB.state.createState({ params: { passengers: 4 }, balloon: { altitude: 500, innerTemp: 273.15 + 85 } });
    climbMax.controls.burner = true;
    run(climbMax, 120);
    assert.ok(climbMax.balloon.vy >= 4.0 && climbMax.balloon.vy <= 6.0, `Dauerheizen 4 Pers=${climbMax.balloon.vy.toFixed(2)} m/s`);

    const vent10 = HB.state.createState({ balloon: { altitude: 800, innerTemp: 273.15 + 75 } });
    let sink10 = 0;
    for (let i = 0; i < 60 / DT; i++) {
      vent10.controls.vent = i < 10 / DT;
      step(vent10, DT); vent10.events.length = 0;
      if (-vent10.balloon.vy > sink10) sink10 = -vent10.balloon.vy;
    }
    assert.ok(sink10 >= 2.5 && sink10 <= 4.5, `10-s-Ventil=${sink10.toFixed(2)} m/s`);

    const vent30 = HB.state.createState({ balloon: { altitude: 800, innerTemp: 273.15 + 75 } });
    let sink30 = 0;
    for (let i = 0; i < 60 / DT; i++) {
      vent30.controls.vent = i < 30 / DT;
      step(vent30, DT); vent30.events.length = 0;
      if (-vent30.balloon.vy > sink30) sink30 = -vent30.balloon.vy;
    }
    assert.ok(sink30 >= 3.8 && sink30 <= 6.0, `30-s-Ventil=${sink30.toFixed(2)} m/s`);
  });

  // Quelle: FAA-H-8083-11B Faustregel (20 lb / 1000 ft³ ≈ 0,320 kg/m³), Kubíček BB26Z (2600 m³ → MTOW 840 kg) &
  // BB30Z (3000 m³ → MTOW 945 kg); Faustregel Außentemperatur (ca. −10 bis −13 kg pro +1 °C bei 2800 m³).
  test('Validierung: Tragkraft-Tabellen nach Volumen und Außentemperatur', () => {
    const base = HB.state.createState({ balloon: { innerTemp: C.MAX_INNER_TEMP } });
    computeDerived(base);
    const specLift = base.derived.liftKg / base.params.volume;
    assert.ok(specLift >= 0.320 * 0.9 && specLift <= 0.320 * 1.1, `specLift=${specLift.toFixed(3)} kg/m³`);

    const bb26 = HB.state.createState({ params: { volume: 2600 }, balloon: { innerTemp: C.MAX_INNER_TEMP } });
    const bb30 = HB.state.createState({ params: { volume: 3000 }, balloon: { innerTemp: C.MAX_INNER_TEMP } });
    computeDerived(bb26);
    computeDerived(bb30);
    assert.ok(bb26.derived.liftKg >= 840 * 0.9 && bb26.derived.liftKg <= 840 * 1.1, `BB26Z lift=${bb26.derived.liftKg.toFixed(0)} kg`);
    assert.ok(bb30.derived.liftKg >= 945 * 0.9 && bb30.derived.liftKg <= 945 * 1.1, `BB30Z lift=${bb30.derived.liftKg.toFixed(0)} kg`);

    const t10 = HB.state.createState({ params: { groundTemp: 273.15 + 10 }, balloon: { innerTemp: 273.15 + 100 } });
    const t20 = HB.state.createState({ params: { groundTemp: 273.15 + 20 }, balloon: { innerTemp: 273.15 + 100 } });
    computeDerived(t10);
    computeDerived(t20);
    const drop10K = t10.derived.liftKg - t20.derived.liftKg;
    assert.ok(drop10K >= 96 && drop10K <= 144, `Tragkraftverlust +10 K=${drop10K.toFixed(1)} kg`);
  });

  // Quelle: Flughandbücher AX-8 (Dienstgipfelhöhe bei Volllast 2000–3000 m; typ. AFM-Grenze 3000 m / 10.000 ft MSL).
  // Prüfung mit 6 Personen (830 kg Gesamtmasse, nahe MTOW) bei 120 °C und 15 °C Boden.
  test('Validierung: Gipfelhöhe bei Volllast (830 kg, 120 °C) zwischen 2000 und 3000 m', () => {
    const s = HB.state.createState({ params: { passengers: 6 }, balloon: { innerTemp: C.MAX_INNER_TEMP } });
    let ceiling = 0;
    for (let h = 0; h <= 6000; h += 10) {
      s.balloon.altitude = h;
      computeDerived(s);
      if (s.derived.netKg <= 0) { ceiling = h; break; }
    }
    assert.ok(ceiling >= 2000 && ceiling <= 3000, `Gipfelhöhe=${ceiling} m`);
  });

  // Quelle: ISO 2533:1975 Standardatmosphäre (0 m: 101325 Pa, 1,225 kg/m³; 2000 m: 79495 Pa, 1,0065 kg/m³). Toleranz ±1 %.
  test('Validierung: ISO 2533 Standardatmosphäre bei 0 m und 2000 m (±1 %)', () => {
    const T0 = 288.15;
    const p0 = A.pressure(T0, 0), r0 = A.density(p0, A.outsideTemp(T0, 0));
    const p2 = A.pressure(T0, 2000), r2 = A.density(p2, A.outsideTemp(T0, 2000));
    assert.ok(Math.abs(p0 - 101325) / 101325 < 0.01, `p(0)=${p0}`);
    assert.ok(Math.abs(r0 - 1.225) / 1.225 < 0.01, `rho(0)=${r0}`);
    assert.ok(Math.abs(p2 - 79495) / 79495 < 0.01, `p(2000)=${p2}`);
    assert.ok(Math.abs(r2 - 1.0065) / 1.0065 < 0.01, `rho(2000)=${r2}`);
  });
}

if (require.main === module) {
  let failed = 0;
  function test(name, fn) {
    try { fn(); console.log('✓', name); }
    catch (e) { failed++; console.log('✗', name, '\n  ', e.message); }
  }
  registerValidationTests(test);
  if (failed) { console.log(`\n${failed} Test(s) fehlgeschlagen`); process.exit(1); }
  console.log('\nAlle Validierungstests bestanden.');
}

module.exports = { registerValidationTests };
