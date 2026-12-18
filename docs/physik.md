# Physikalisches Modell

Ziel: qualitativ richtig, quantitativ plausibel, in Echtzeit im Browser. Alle Modellparameter stehen in
[`src/physics/constants.js`](../src/physics/constants.js), die Standard-Ballondaten in [`src/state.js`](../src/state.js).

---

## 1. Modellgleichungen

### Atmosphäre (`src/physics/atmosphere.js`)
- **Temperatur**: lineare Abnahme mit der Höhe $h \in [0, 11\,000]\,\text{m}$:
  `T(h) = T_Boden − LAPSE · h`.
- **Druck**: barometrische Höhenformel der Troposphäre:
  `p(h) = P0 · (1 − LAPSE · h / T_Boden)^(G / (R_AIR · LAPSE))`.
- **Dichte**: ideales Gasgesetz für trockene Luft: `ρ = p / (R_AIR · T)`.
- **Windprofil**: außerhalb von Parcours-Schichten Potenzgesetz `u(h) = u10 · (max(h, 1) / 10)^0,14`;
  im Parcours stückweise konstante Schichten, über 20 m weich überblendet.

### Kräfte & Bewegung (`src/physics/balloon.js`)
- **Auftrieb** (Gewicht der verdrängten Außenluft): `F_A = ρ_außen · V · G`.
- **Gewicht der Innenluft**: `F_innen = −ρ_innen · V · G`. Die Hülle ist unten offen, innen herrscht
  Umgebungsdruck, also gilt `ρ_innen = p(h) / (R_AIR · T_innen)`.
- **Festes Gewicht**: `F_G = −(emptyMass + passengers · PERSON_MASS) · G`.
- **Luftwiderstand**: quadratisch in Vertikal- und Horizontalrichtung,
  `F_w = −½ · ρ_außen · c_w · A · v · |v|`, mit Kugel-Ersatzquerschnitt `A = π · r²`, `r = (3V / 4π)^(1/3)`.
- **Trägheit**: `m_träg = m_fest + m_innen + ADDED_MASS · m_verdrängt`. Durch die mitbewegte Außenluftmasse
  reagiert der Ballon so träge wie ein echter. Am Boden (`altitude ≤ g0`) verhindert die Bodenreaktion ein
  Einsinken und sorgt für Haftreibung (`vx = 0`).
- **Schwebetemperatur** (Auftrieb = Gesamtgewicht):
  `T_schwebe = p / (R_AIR · (ρ_außen − m_fest / V))`.
  Mit Standardwerten (2800 m³, 590 kg, 15 °C auf Meereshöhe) ergibt sich **74,9 °C** (bei 4 Personen / 670 kg: **84,9 °C**).

### Wärmehaushalt (`src/physics/balloon.js`)
- **Heizen**: `dT/dt|_Brenner = BURNER_POWER / (m_innen · CP_AIR)` ≈ **1,05 K/s** bei Schwebetemperatur.
- **Abkühlung (Newton-Näherung)**: `dT/dt|_Verlust = −(ENVELOPE_LOSS + vent · VENT_LOSS) · (T_innen − T_außen)`.
- **Temperaturobergrenze**: `MAX_INNER_TEMP = 393,15 K (120 °C)`.

---

## 2. Konstanten und Parameter mit Quellen

Jede Konstante in `src/physics/constants.js` sowie die Standardwerte in `src/state.js` ist belegt oder als
bewusste Spielvereinfachung gekennzeichnet:

| Symbol | Wert | Einheit | Herkunft / Quelle |
|---|---|---|---|
| `G` | `9.81` | m/s² | Normfallbeschleunigung (ISO 2533 / SI-Konvention) |
| `R_AIR` | `287.05` | J/(kg·K) | Spezifische Gaskonstante trockener Luft (ISO 2533:1975) |
| `P0` | `101325` | Pa | Standarddruck auf Meereshöhe (ISO 2533:1975) |
| `LAPSE` | `0.0065` | K/m | Temperaturgradient der Troposphäre (ISO 2533:1975) |
| `CP_AIR` | `1005` | J/(kg·K) | Spezifische Wärmekapazität trockener Luft bei konstantem Druck (≈ 20–100 °C) |
| `BURNER_POWER` | `3.0e6` | W | Effektive Heizleistung eines Hauptbrenners: Ultramagic MK-21 (2,8 Mio. kcal/h = 3,26 MW bei 6 bar), Cameron Shadow Single (12 Mio. BTU/h = 3,52 MW) × ~80–85 % therm. Wirkungsgrad ≈ 2,8–3,0 MW; Lladó-Gambín (2016) gibt +1 K/s an. *Hinweis Spielvereinfachung:* Echte Doppelbrenner leisten voll ~6–7 MW; 3,0 MW entsprechen einem einzelnen Hauptbrenner und halten Tafel I spielbar (~23 s Echtzeit). |
| `ENVELOPE_LOSS` | `0.0019` | 1/s | Kalibriert an Lladó-Gambín (2016: 300–600 kW Verlust, −0,10 bis −0,25 K/s, 10–28 % Tastverhältnis) & FAA-H-8083-11B Kap. 7 (4 s Brennen / 25–40 s Pause = 10–16 %). Ergibt 325 kW / 10,8 % bei 3 Pers. und 369 kW / 12,3 % bei 4 Pers. |
| `VENT_LOSS` | `0.015` | 1/s | Kalibriert an Auftriebsausstrom durch ein offenes Parachute-Ventil (~42 m³/s bei Δp ≈ 37 Pa, ~6–7 m² Öffnungsquerschnitt) und zulässigen Sinkraten (FAA-H-8083-11B / Flughandbücher: normal 1–3 m/s, max. ~4–5,6 m/s). |
| `MAX_INNER_TEMP` | `393.15` | K | 120 °C zulässige Dauer-Hüllentemperatur (EASA TCDS BA.013 Cameron & BA.014 Ultramagic: 120–121 °C; FAA-H-8083-11B: 250 °F ≈ 121 °C). |
| `CD_VERTICAL` | `0.5` | – | Vertikaler Widerstandsbeiwert einer Tropfen-/Kugelform (Lladó-Gambín 2016: 0,4–0,5; LTA-Bereich inkl. Korb-Nachlauf 0,5–0,7; 0,5 hält gleichzeitig die Gold-Vorgabe im Parcours `wiese.js` ein). |
| `CD_HORIZONTAL` | `0.4` | – | Horizontaler Widerstandsbeiwert einer Tropfen-/Kugelform bei hohem Re (Kugel ~0,47, tropfenförmige Hülle ~0,3–0,45). |
| `ADDED_MASS` | `0.5` | – | Theoretischer Wert der mitbeschleunigten Außenluft für eine Kugel in Potentialströmung (0,5; LTA-Literatur: 0,25–0,5). |
| `PERSON_MASS` | `80` | kg | Konventionelle Standard-Personenmasse im Lehrspiel (Luftfahrt-Standard inkl. Kleidung ca. 77–84 kg). |
| `WIND_REF_HEIGHT` | `10` | m | Meteorologische Standard-Referenzhöhe für Bodenwind (WMO / IEC 61400-1). |
| `WIND_EXPONENT` | `0.14` | – | Hellmann-/Potenzgesetz-Exponent für offenes Gelände (≈ 1/7 ≈ 0,143; Touma 1977 / IEC 61400-1). |
| `params.volume` | `2800` | m³ | Typischer 3–4-Personen-Ballon (FAI-Klasse AX-8): Mitte zwischen „90er“ (2550–2600 m³, z. B. Cameron Z-90, Ultramagic M-90, Kubíček BB26Z) und „105er“ (2970–3000 m³, z. B. Z-105, M-105, BB30Z). |
| `params.emptyMass` | `350` | kg | Typische Leermasse inkl. voller Gasflaschen (Hülle ~90–160 kg + Korb/Brenner ~90–130 kg + 2–3 Flaschen à ~50–55 kg voll ≈ 310–410 kg; vgl. Kubíček BB26Z/BB30Z MLW 340–410 kg). |

---

## 3. Abgleich mit realen Ballondaten

Validiert durch [`tests/validation.test.js`](../tests/validation.test.js) (eingebunden in [`tests/physics.test.js`](../tests/physics.test.js)):

| Kennzahl | Reale Daten (Quelle) | Modell vorher | Modell nachher |
|---|---|---|---|
| **Hüllenvolumen** (3–4 Pers.) | 2550–3000 m³ (Cameron Z-90/Z-105, Kubíček BB26Z/BB30Z, Ultramagic M-90/M-105) | 2800 m³ | 2800 m³ |
| **Leermasse inkl. Gas** | ~310–410 kg (Kubíček MLW 340–410 kg; Hülle + Korb + Brenner + 2–3 volle Flaschen) | 350 kg | 350 kg |
| **Brennerleistung** | Einzel-Hauptbrenner ~3,3–3,5 MW (Ultramagic MK-21, Cameron Shadow) × ~80–85 % Effizienz → ~2,8–3,0 MW effektiv; Doppelbrenner voll ~6–7 MW | 3,0 MW | 3,0 MW *(bewusste Wahl: s. u.)* |
| **Heizrate** | ≈ +1,0 K/s (Lladó-Gambín 2016) | 1,05 K/s | 1,05 K/s |
| **Schwebetemperatur** (15 °C, 3–4 Pers.) | 75–100 °C (Flughandbücher) | 74,9 °C (3 Pers.) / 84,9 °C (4 Pers.) | 74,9 °C (3 Pers.) / 84,9 °C (4 Pers.) |
| **Höchsttemperatur** | 120–121 °C / 250 °F (EASA TCDS BA.013/014, FAA-H-8083-11B) | 120 °C | 120 °C |
| **Wärmeverlust im Schwebeflug** | 300–600 kW; Abkühlrate −0,10 bis −0,25 K/s (Lladó-Gambín 2016) | 273 kW / −0,096 K/s *(etwas zu niedrig)* | **325 kW / −0,114 K/s** (3 Pers.) bzw. **369 kW / −0,133 K/s** (4 Pers.) |
| **Brenner-Tastverhältnis & Gasverbrauch** | 10–28 % (Lladó-Gambín 2016), 4 s / 25–40 s = 10–16 % (FAA-H-8083-11B); 25–45 kg/h Propan | 9,1 % (~26,5 kg/h bei η=0,8) | **10,8 %** (~31,5 kg/h) bei 3 Pers., **12,3 %** (~35,8 kg/h) bei 4 Pers. |
| **Aufheizzeit (Kaltstart → Abheben)** | ~50–90 s ab kalter aufgerichteter Hülle bei +1 K/s | 68,3 s | 69,0 s (Tafel I bei 2× Zeitraffer: 22,9 s Echtzeit) |
| **Steigrate** | Normal 1–3 m/s; Betriebslimit ~4–5 m/s / 800–1000 fpm (FAA-H-8083-11B) | 15-s-Stoß: 3,59 m/s; Dauer max.: 6,57 m/s (3 Pers.) *(etwas hoch)* | 15-s-Stoß: **3,51 m/s**; Dauer max.: **5,59 m/s** (4 Pers.) / **6,57 m/s** (3 Pers.) |
| **Sinkrate mit Ventil** | Kontrolliert 1–3 m/s; Limit 4–5 m/s (FAA-H-8083-11B) | 10 s: −5,03 m/s; 30 s: −7,24 m/s *(unrealistisch steil)* | 10 s: **−3,87 m/s**; 30 s: **−5,60 m/s** |
| **Tragkraft-Faustregeln** | 20 lb/1000 ft³ ≈ 0,320 kg/m³ (FAA); BB26Z MTOW 840 kg, BB30Z MTOW 945 kg; ~−11 bis −13 kg/°C bei 2800 m³ | 0,327 kg/m³ (916 kg @ 120 °C); 851 kg / 982 kg; −11,9 kg/K | 0,327 kg/m³ (916 kg @ 120 °C); 851 kg / 982 kg; −11,9 kg/K |
| **Gipfelhöhe bei Volllast** | 2000–3000 m bei Volllast (AX-8; typ. AFM-Grenze 3000 m / 10.000 ft) | 2410 m (6 Pers. = 830 kg) | 2410 m (6 Pers. = 830 kg) |

### Zielkonflikte Realismus vs. Spielbarkeit
1. **Brennerleistung (3,0 MW vs. 6–7 MW Doppelbrenner)**: Ein moderner Doppelbrenner leistet bei vollem Zug
   beider Einheiten bis zu 6–7 MW (ca. 2 K/s Heizrate), im normalen Flugbetrieb feuert die Pilotin jedoch meist
   nur einen Block (~3 MW effektiv → ≈ +1 K/s).
   - **Mit 3,0 MW (gewählt)**: Heizrate (≈ 1,05 K/s), Tastverhältnis (10,8–12,3 %), Steigraten und Kaltstart (~69 s)
     liegen genau im realen Betriebsbereich, und Tafel I ist mit `2×`-Zeitraffer in **22,9 s** Echtzeit lösbar
     (Ziel: 20–40 s).
   - **Mit 6–7 MW**: Würde Tafel I auf ~11 s verkürzen (zu hektisch, kaum Zeit zum Beobachten der Teilchen).
     Falls später gewünscht, ließe sich optional eine zweite „Doppelbrenner-Boost“-Stufe ergänzen.
2. **Hüllenverlust & Vertikalwiderstand (`0,0019 / 0,5` vs. `0,0022 / 0,65`)**: Im Parcours [`src/courses/wiese.js`](../src/courses/wiese.js)
   liegt die Gold-Schwelle bei `240 s` (Demo-Flug benötigt mit den alten Parametern `235 s`). Mit `ENVELOPE_LOSS = 0,0022`
   und `CD_VERTICAL = 0,65` steigt die Wertungszeit auf `247 s` (Silber → Test schlägt fehl). Mit `ENVELOPE_LOSS = 0,0019`,
   `VENT_LOSS = 0,015` und `CD_VERTICAL = 0,5` bleiben alle Realdaten-Tests grün und `wiese` erreicht Gold (`238 s`).
   *Vorschlag:* Falls ein noch stärkerer Korb-/Schürzen-Widerstand (`CD_VERTICAL = 0,65`) gewünscht ist, müsste die
   Gold-Schwelle in `wiese.js` von `240 s` auf `250 s` angepasst werden.

---

## 4. Bewertung bewusster Vereinfachungen (Lohnen sich Erweiterungen für Laien?)

1. **Brennerleistung abhängig von der Höhe**
   - *Physik*: Die Verbrennungsrate hängt vom Sauerstoffpartialdruck bzw. Düsendruck ab; zwischen 0 und 1000 m sinkt
     die Dichte um ~9 %, bei 2400 m um ~21 %. Zudem sinkt `m_innen` im gleichen Maß, wodurch die Heizrate `dT/dt = P / (m_innen · c_p)`
     in der Höhe ohnehin konstant bliebe – fiele `P` proportional zu `ρ`, bliebe `dT/dt` sogar exakt gleich!
     In der Praxis brennt Propan bei geringerem Gegendruck etwas magerer, die Gipfelhöhe (Tafel VI) hängt aber
     ausschließlich vom Gleichgewicht `T_innen = MAX_INNER_TEMP` ab, **nicht** von der Brennerleistung.
   - *Lohnt es sich?* **Nein.** Der Effekt ist in normalen Fahrthöhen (< 1000 m) kaum spürbar und erklärt Laien nichts
     über das Flugprinzip (eher Verwirrung in Tafel VI).

2. **Ventil als Massenstrom statt lineare Abkühlung**
   - *Physik*: Real treibt der Innendruck-Überschuss (Kamineffekt) $\Delta p = (\rho_{\text{außen}} - \rho_{\text{innen}}) g H \propto \Delta T$
     die warme Luft durch die Ventilöffnung $A_v$:
     `V̇ = c_d · A_v · √(2 · Δp / ρ_innen) ∝ √ΔT`.
     Das bedeutet: der effektive Verlustkoeffizient `k_vent ∝ √(ΔT) / ΔT = 1 / √ΔT` ist bei kleinem `ΔT` etwas stärker
     und bei sehr heißer Hülle etwas schwächer als eine Konstante (`±20 %` Abweichung an den Rändern um `ΔT = 60 K`).
   - *Lohnt es sich?* **Optional / geringe Priorität.** Unsere lineare Näherung mit `VENT_LOSS = 0,015 /s` deckt im
     typischen Betriebsbereich (`ΔT = 50–90 K`) bereits ~80–90 % des Verhaltens ab. Didaktisch reicht das Bild
     „oben strömt warme Luft heraus, unten kalte nach“; eine `√ΔT`-Korrektur wäre einfach nachzurüsten, verändert
     das Spielgefühl für Laien aber kaum.

3. **Sonneneinstrahlung**
   - *Physik*: Bei starker Sonne absorbiert eine dunkle Hülle ~100–200 W/m² über ihre projizierte Fläche (~200 m²),
     was nach Abzug der konvektiven Außenkühlung etwa **20–70 kW** netto in die Innenluft einträgt (~5–15 % des
     Schwebe-Wärmebedarfs, vgl. Bormann et al. / Solar-Montgolfièren).
   - *Lohnt es sich?* **Nein (didaktisch sogar kontraproduktiv).** In **Tafel V („Das Wetter“)** lernen Laien die
     Kernaussage „warme Sommertage tragen schlechter als kühle Morgenstunden“. Zusätzliche Sonnenheizung am Nachmittag
     würde den Auftrieb nicht nennenswert retten (da `MAX_INNER_TEMP = 120 °C` das Limit bleibt), aber das
     Schwebegleichgewicht verkomplizieren und das zentrale Lernziel verwässern.

4. **Weitere bekannte Grenzen**
   - **Kein Gasverbrauch**: Eine 3-Personen-Fahrt verbraucht ca. 36 kg/h Propan; im 7-min-Parcours sind das nur ~4 kg
     (< 1 % der Gesamtmasse von 590 kg) – vernachlässigbar für die Dynamik.
   - **Einkammer-Temperatur & Newton-Kühlung**: Die Hülle hat real ein Temperaturgefälle zwischen Kuppel (Sensor, max. 120 °C)
     und Hüllenmund; Strahlung macht ~70 % des Wärmeverlusts aus (Lladó-Gambín 2016) und skaliert mit `T⁴ − T_a⁴`,
     was um `ΔT = 60–90 K` gut durch `ENVELOPE_LOSS = 0,0019 /s` linearisiert wird.
   - **Konstantes Hüllenvolumen & trockene Luft**: Elastische Dehnung (< 2 %) und Luftfeuchte (< 1,3 % Dichteunterschied
     bei 30 °C) ändern an der Physik für Laien nichts.

---

## 5. Quellen

- **ISO 2533:1975**: *Standard Atmosphere* (Bodendruck 101 325 Pa, Temperaturgradient 0,0065 K/m, `R = 287,05 J/(kg·K)`, Dichte 1,225 kg/m³ bei 0 m und 1,0065 kg/m³ bei 2000 m).
- **FAA-H-8083-11B**: *Balloon Flying Handbook*, Federal Aviation Administration (Ch. 2/5/7: max. Hüllentemperatur 250 °F ≈ 121 °C; Auftriebs-Faustregel 20 lb / 1000 ft³ ≈ 0,320 kg/m³; Schwebeflug-Rhythmus ca. 4 s Brennen alle 25–40 s; typische und maximale Steig-/Sinkraten 100–300 fpm bzw. 800–1000 fpm ≈ 4–5 m/s).
- **EASA TCDS BA.013 & BA.014**: Type Certificate Data Sheets für *Cameron Hot Air Balloons* und *Ultramagic Manned Free Hot Air Balloons* (zulässige Dauer-Hüllentemperatur 120–121 °C).
- **Hersteller-Datenblätter & Flughandbücher**:
  - Cameron Balloons: *Z-90 / Z-105* (2549 / 2974 m³, max. 121 °C) & *Shadow / Super Shadow Burner* (Single Main 12 Mio. BTU/h = 3,52 MW; Single incl. Whisper 6,3 MW; Double 7,0 MW bei 100 psi).
  - Kubíček Balloons: *BB26Z / BB30Z* (2600 / 3000 m³, MTOW 840 / 945 kg, Minimum Landing Weight 340 / 410 kg).
  - Ultramagic Balloons: *M-90 / M-105* (2550 / 2970 m³) & *MK-21 Burner* (2,8 Mio. kcal/h ≈ 3,26 MW bei 6 bar).
- **Lladó-Gambín, A. (2016)**: *Heat Transfer Model for Hot Air Balloons*, Master's Thesis (Betreuung D. Dunn-Rankin), UC Irvine ([eScholarship](https://escholarship.org/uc/item/68j7s6j5)) – Hüllenverlust 300–600 kW (~70 % Strahlung, ~20–30 % Konvektion), Heizrate +1 K/s, Abkühlrate −0,10 bis −0,25 K/s, Tastverhältnis 10–28 %.
- **Bormann, A., Herrmann, J. P. & Skutnik, S.**: *Alternative Buoyancy Concepts / HeiDAS* – Thermografie und Gesamtwärmeverlust (~569 kW bei ~3000 m³).
- **Touma, J. S. (1977) / IEC 61400-1**: Windprofil-Potenzgesetz über offenem Gelände (`z_ref = 10 m`, Exponent `α ≈ 0,14`).
