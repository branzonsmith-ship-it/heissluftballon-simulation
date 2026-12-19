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

**11:33** Validation and audit numbers written. Documents written.

## Hypotheses that did not survive

- "The box is the normal October morning." It appeared on 31 % of mornings under these criteria. Southward flow at every level was almost as common.
- "A finer pilot balloon reading is always better." No. See 11:21.
- "The pilot balloon is limited by reading accuracy." No. Staleness (1.1 m/s per hour) and distance (1.5 m/s over 17 km) dominate.

## The strongest reason the main result might disappear

Pair 1 rests on a northward flow of 4 m/s near 800 m that is present on one morning and absent on the other. It is consistent across six hourly analyses on both days. But it is model output, and the model's levels are 100 to 250 m apart at that height. The 12 UTC radiosonde of each day is the independent check, and it has not been made.

## Open questions

1. Do IGRA soundings confirm the turning heights? Station USM00072365, 12 UTC.
2. What is the true field elevation and how should model ground (1575.5 gpm) be reconciled with it?
3. How wrong is the linear heat loss? Needs a measured fuel flow for a balloon of this size.
4. How much better is a pilot who corrects in flight than the open-loop plan?
5. Does the gust model resemble measured turbulence in a stable morning layer?
6. Is 13 UTC the right hour? Dawn patrol flies an hour earlier.
