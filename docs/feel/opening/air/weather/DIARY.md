# Research diary · 2026-12-19, one hour

Times in UTC.

**11:06** Read CLAUDE.md, the shared physics, `wind/`, `air/` and Fable-10.md. Branched `fable/atmosphere-research` from `codex/balloon-opening`.

**11:08 Failed: IGRA.** `www.ncei.noaa.gov`, the University of Wyoming archive and Open-Meteo are blocked by the network policy of this environment. No official IGRA mirror was found on an allowed host. The fetch tool that could reach those hosts passes pages through a language model, which is unacceptable for numbers with provenance. Decision: use what NOAA publishes on AWS. HRRR analyses for the air above, ISD for measured surface conditions. Cost of that decision: nothing above the ground is a measurement.

**11:10** HRRR native-level files allow byte-range reads. Height, temperature, humidity and wind of one level are contiguous, so one request of 7 MB per level is enough. One morning takes 3 to 6 s. 100 columns fetched, no failures.

**11:19 Surprise: hydrostatic residuals.** Adjacent HRRR levels disagree with the hypsometric equation by up to 3.3 m per layer (median 1.0 m), alternating in sign, at most 0.26 % in total over 2.5 km. Hypothesis, not verified: heights and pressures are staggered differently in the post-processor. Density is computed from pressure and temperature directly, so results are unaffected. The test suite bounds the residual.

**11:20 Failed: first gust model.** A hard cut at Richardson number 0.25 gave gusts of 0.86 m/s in a 1.2 m/s flow at 40 m. Replaced by a long-tailed stability function and a cap of 0.6 m/s. Still a procedural approximation with no turbulence measurement behind it.

**11:21 Failed: first pilot balloon estimator.** Differencing positions every 10 s gave a wind error of 1.13 m/s. Plans built on it brought the balloon home on 2 of 80 mornings. A straight-line fit over 60 s reduced the error to 0.15 m/s and raised that to 26. Longer windows were worse again because they smear the turning height. There is a real optimum.

**11:23 Surprise: the ground wind in the analysis is poor.** At KABQ the analysed 10 m wind is 1.4 m/s weaker than the measurement on average and 2.4 m/s off as a vector. That is larger than the tolerance used to call two mornings alike. The pair search therefore also requires the measured KABQ wind to match. Only 5 of 3160 pairs pass.

**11:26 Failed: slow replay.** The autopilot switched the burner thousands of times and the replay took minutes. It now decides once per second and holds, which is also closer to how a burner is used. Replay of four flights takes 6 s.

**11:31 Surprise: the same inputs reach twice the height.** The burner record that peaks at 611 m on 2021-10-04 peaks at 1253 m on 2023-10-06, with 0.4 K difference at the ground. The audit explains it: the game balloon is almost neutrally stable in its own atmosphere (0.5 kg per 100 m) and strongly stable in real morning air (12 kg per 100 m). Height bought by a burn depends on the air above.

**11:33** Validation and audit numbers written. Documents written. First report sent at 11:40.

**11:41 Access to the radiosonde archive granted.** Downloaded the station file for USM00072365 (90 MB) and read the official format description before writing the parser.

**11:44 Surprise: the missing sounding was filed under another hour.** Selecting hour 12 dropped 2021-10-04, one half of the main pair. Its morning sounding carries the nominal hour 11 (released 10:59). The format description warns that this hour is set by the provider. The selection now takes hour 11 or 12. One morning, 2024-10-14, has no sounding at all.

**11:45 Failed: heights.** 20 of 79 soundings (GTS source) report height only on mandatory pressure levels. The first parser dropped all other levels and silently put the ground at the 700 hPa level. Heights are now computed hypsometrically from the station elevation and re-anchored at every reported height. Computed and reported heights agree within 25 m. One sounding (2023-10-08) reports only wind below 700 hPa.

**11:48 Result: pair 1 confirmed by measurement.** Southward wind at every level up to 1000 m on 2021-10-04. Turn at 550 m and 4.5 m/s northward at 780 m on 2023-10-06. Pair 2 confirmed in direction, with a weaker drainage flow than analysed on 2021-10-17.

**11:49 Correction: staleness.** With 11, 12 and 13 UTC for all 80 mornings, analyses one hour apart differ by 1.6 to 1.8 m/s, not 1.1 m/s as the four-day sample said. Part of it is analysis error.

## Hypotheses that did not survive

- "The box is the normal October morning." It appeared on 31 % of mornings under these criteria. Southward flow at every level was almost as common.
- "A finer pilot balloon reading is always better." No. See 11:21.
- "The pilot balloon is limited by reading accuracy." No. Staleness (up to 1.7 m/s per hour) and distance (1.5 m/s over 17 km) dominate.
- "The analysis can stand in for a measurement on any single morning." No. Against the sonde it is unbiased but 2 m/s off, and it agrees on the pattern on 48 of 79 mornings.

## The strongest reason the main result might disappear

Pair 1 rests on a northward flow of 4 m/s near 800 m that is present on one morning and absent on the other. It is consistent across six hourly analyses on both days. The morning radiosondes of both days have since confirmed it at the Sunport. What remains: the sonde flies 17 km from the launch field and two hours before launch, and nothing measures the air above the field itself.

## Open questions

1. Answered for the two pairs (see BOX.md). Open: a pair search restricted to mornings where sonde and analysis agree.
2. What is the true field elevation and how should model ground (1575.5 gpm) be reconciled with it?
3. How wrong is the linear heat loss? Needs a measured fuel flow for a balloon of this size.
4. How much better is a pilot who corrects in flight than the open-loop plan?
5. Does the gust model resemble measured turbulence in a stable morning layer?
6. Is 13 UTC the right hour? Dawn patrol flies an hour earlier.
