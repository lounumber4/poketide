# ManaTide 4.2 matched champion balance

## Findings

The 10,000 matched starts brought Weight spread from **8.42% to 1.84%**. The widest tuned core spread was 6.83%. Mean survival fell from 189.0 to 181.3 s. First clears fell from 37.16% to 35.13%.

The separate 2,000-start sample averaged 183.6 s and 35.80% first clears. Weight spread reached **8.45%**. Overall difficulty stayed close to the matched run. The sample did not reproduce its tight champion spreads. A further 10,000 unused starts yielded 10.36% Weight spread with different leaders. Only the matched sample met the spread targets.

Boss tuning narrowed the range of lethal encounters while preserving each boss’s move sequence, second phase, rewards and spawn eligibility. See [all 30 bosses](boss-outliers-42.md) for both sets of measurements and [the JSON results](balance-42-10k.json) for the underlying aggregates.

## Matched starts

**Live 4.2 · ea60660a**

| Champion | n | Mean s | Median s | Bosses | Clear % | Boss kills / arrivals % | Mini | Kills | Level | 180 s % | DPS | Weight |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sylvara | 2000 | 182.1 | 89.9 | 0.982 | 34.50 | 71.69 | 2.07 | 380.3 | 10.49 | 33.10 | 562.0 | 95.15 |
| Rhogar | 2000 | 193.7 | 113.1 | 1.077 | 39.15 | 70.30 | 2.40 | 427.1 | 11.40 | 37.20 | 562.3 | 103.03 |
| Vhalrik | 2000 | 196.5 | 116.4 | 1.105 | 38.25 | 68.08 | 2.35 | 422.1 | 11.37 | 37.85 | 575.3 | 103.57 |
| Kaelis | 2000 | 192.8 | 109.2 | 1.067 | 36.35 | 71.10 | 2.30 | 403.9 | 11.20 | 35.30 | 581.7 | 100.77 |
| Ilyrien | 2000 | 179.9 | 73.9 | 1.054 | 37.55 | 76.94 | 2.13 | 380.9 | 9.83 | 34.90 | 548.3 | 97.49 |
| Roster | 10000 | 189.0 | 105.4 | 1.057 | 37.16 | 71.46 | 2.25 | 402.9 | 10.86 | 35.67 | 565.9 | 100.00 |

**Tuned 4.2**

| Champion | n | Mean s | Median s | Bosses | Clear % | Boss kills / arrivals % | Mini | Kills | Level | 180 s % | DPS | Weight |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sylvara | 2000 | 180.8 | 87.1 | 0.974 | 34.50 | 71.49 | 2.04 | 376.4 | 10.42 | 33.00 | 552.6 | 99.15 |
| Rhogar | 2000 | 181.1 | 109.1 | 0.972 | 35.20 | 69.21 | 2.21 | 397.1 | 10.81 | 33.10 | 521.3 | 99.46 |
| Vhalrik | 2000 | 183.7 | 112.3 | 0.996 | 34.65 | 66.85 | 2.18 | 393.3 | 10.81 | 34.20 | 526.8 | 99.92 |
| Kaelis | 2000 | 186.2 | 101.3 | 1.006 | 34.45 | 70.38 | 2.19 | 387.5 | 10.93 | 33.50 | 553.9 | 100.99 |
| Ilyrien | 2000 | 174.6 | 71.1 | 1.034 | 36.85 | 79.10 | 2.11 | 371.4 | 9.69 | 34.00 | 545.8 | 100.49 |
| Roster | 10000 | 181.3 | 94.9 | 0.996 | 35.13 | 71.24 | 2.15 | 385.1 | 10.53 | 33.56 | 540.1 | 100.00 |

**Roster spreads**

| Measure | Before spread % | After spread % | Validation spread % | Largest tuned deviation % |
|:---|---:|---:|---:|---:|
| Mean survival | 8.77 | 6.38 | 8.47 | 3.69 |
| First clear | 12.51 | 6.83 | 11.17 | 4.90 |
| Bosses | 11.68 | 6.17 | 11.59 | 3.72 |
| Kills | 11.62 | 6.67 | 7.03 | 3.56 |
| Effective DPS | 5.90 | 6.04 | 11.25 | 3.47 |
| Weight | 8.42 | 1.84 | 8.45 | 0.99 |

Survival is elapsed combat time up to death or 510 s. Clear is the share of starts with at least one boss kill. Boss kills / arrivals pools the two counts. Mini counts credited hunter kills. Kills include bosses. DPS averages credited damage per run divided by elapsed combat time after mitigation and remaining-HP caps. The checkpoint is survival to 180 s. Weight is 100 times the average ratio to the roster mean on mean survival, clear, bosses per start, kills per start and DPS. Spread is 100 × (max − min) / mean using unrounded values, including percentages.

## Global difficulty

| Build | Mean s | Clear % | Bosses | Kills | DPS | Reached 510 s % |
|:---|---:|---:|---:|---:|---:|---:|
| Tuned 4.1 | 179.7 | 34.65 | 0.961 | 380.1 | 523.8 | 11.15 |
| Live 4.2 | 189.0 | 37.16 | 1.057 | 402.9 | 565.9 | 12.07 |
| Tuned 4.2 | 181.3 | 35.13 | 0.996 | 385.1 | 540.1 | 11.60 |
| Validation 2k | 183.6 | 35.80 | 1.014 | 388.2 | 531.5 | 11.50 |
| Replication 10k | 186.9 | 36.17 | 1.041 | 397.3 | 552.6 | 12.10 |

Relative to the 4.1 reference in the integration report balance-10k.md, tuned 4.2 differs by 1.58 s and 0.48 percentage points. Global wave, spawn, reward and level curves are unchanged. The roster averages hide distinct survival curves, especially the gap in median survival between Ilyrien and Vhalrik.

## Out-of-sample validation

| Champion | n | Mean s | Median s | Bosses | Clear % | Boss kills / arrivals % | Mini | Kills | Level | 180 s % | DPS | Weight |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sylvara | 400 | 185.0 | 85.6 | 1.018 | 37.25 | 72.94 | 2.10 | 380.1 | 10.64 | 35.50 | 508.3 | 99.75 |
| Rhogar | 400 | 181.4 | 109.7 | 0.990 | 34.75 | 69.84 | 2.19 | 398.2 | 10.75 | 33.00 | 520.0 | 98.79 |
| Vhalrik | 400 | 180.0 | 113.4 | 0.945 | 33.25 | 65.74 | 2.20 | 382.8 | 10.63 | 33.25 | 515.9 | 95.96 |
| Kaelis | 400 | 193.6 | 116.5 | 1.052 | 36.50 | 69.47 | 2.29 | 403.5 | 11.21 | 35.50 | 568.1 | 104.42 |
| Ilyrien | 400 | 178.0 | 74.7 | 1.063 | 37.25 | 77.98 | 2.13 | 376.2 | 9.72 | 35.00 | 545.4 | 101.08 |
| Roster | 2000 | 183.6 | 101.3 | 1.014 | 35.80 | 71.10 | 2.18 | 388.2 | 10.59 | 34.45 | 531.5 | 100.00 |

Kaelis led at 104.42 and Vhalrik trailed at 95.96. The largest gap was in bosses. The first-clear range was 4.00 percentage points. With 400 starts each, a single champion’s first-clear estimate near 35% has a standard error of roughly 2.4 percentage points. The holdout results did not guide tuning.

To put 400 starts per champion in context, 2,000 stratified bootstrap replicates each drew 20 starts with replacement from every tuned champion, plane and profile cell. The table compares the observed max–min spread with the distribution expected at that size. This is a sampling diagnostic using the tuned data. It cannot establish equivalence or remove tuning bias.

| Measure | Observed 2k spread % | Resampled median % | 2.5th % | 97.5th % |
|:---|---:|---:|---:|---:|
| Mean survival | 8.47 | 10.48 | 4.03 | 18.78 |
| First clear | 11.17 | 14.87 | 5.66 | 26.81 |
| Bosses | 11.59 | 16.09 | 6.08 | 29.62 |
| Kills | 7.03 | 12.27 | 4.86 | 21.77 |
| Effective DPS | 11.25 | 16.64 | 6.77 | 30.37 |
| Weight | 8.45 | 11.91 | 4.74 | 21.66 |

### Supplemental 10,000-start replication

The 2,000-start validation showed wider spreads. A separate run matched the original 10,000-start sample size on unused seeds. The two holdouts are reported separately. Neither holdout was pooled with training data or used to choose parameters.

| Champion | n | Mean s | Median s | Bosses | Clear % | Boss kills / arrivals % | Mini | Kills | Level | 180 s % | DPS | Weight |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sylvara | 2000 | 196.0 | 94.5 | 1.111 | 37.95 | 73.10 | 2.28 | 409.3 | 11.06 | 36.15 | 590.0 | 105.28 |
| Rhogar | 2000 | 187.5 | 110.5 | 1.028 | 36.20 | 69.97 | 2.30 | 413.2 | 11.07 | 35.00 | 558.4 | 100.84 |
| Vhalrik | 2000 | 191.7 | 115.4 | 1.061 | 36.45 | 66.98 | 2.31 | 410.8 | 11.15 | 36.30 | 542.1 | 101.36 |
| Kaelis | 2000 | 186.5 | 105.9 | 0.995 | 34.35 | 69.24 | 2.20 | 388.1 | 10.89 | 33.25 | 551.9 | 97.59 |
| Ilyrien | 2000 | 172.7 | 72.3 | 1.008 | 35.90 | 77.85 | 2.05 | 365.0 | 9.50 | 33.65 | 520.5 | 94.92 |
| Roster | 10000 | 186.9 | 101.3 | 1.041 | 36.17 | 71.23 | 2.23 | 397.3 | 10.74 | 34.87 | 552.6 | 100.00 |

| Measure | Matched 10k spread % | Fresh 10k spread % | Resampled 10k median % | 2.5th % | 97.5th % |
|:---|---:|---:|---:|---:|---:|
| Mean survival | 6.38 | 12.48 | 7.03 | 3.32 | 11.60 |
| First clear | 6.83 | 9.95 | 9.18 | 4.04 | 14.99 |
| Bosses | 6.17 | 11.19 | 9.03 | 3.74 | 15.93 |
| Kills | 6.67 | 12.15 | 8.16 | 3.62 | 13.13 |
| Effective DPS | 6.04 | 12.59 | 9.41 | 3.77 | 16.20 |
| Weight | 1.84 | 10.36 | 5.54 | 2.00 | 10.46 |

These resamples use 100 draws per cell. The observed survival spread of 12.48% exceeded the resampled 97.5th percentile of 11.60%, and Weight spread was close to the upper end of its range. Sylvara led on the larger holdout, while Ilyrien had the lowest Weight, mean survival, kills and DPS. Kaelis and Vhalrik reversed their order relative to the smaller holdout. Ilyrien had the shortest median survival and the fewest kills in all three tuned samples. The data support a closer match on the tuning set, with persistent differences in performance on fresh seeds.

## Tuning decisions

| Champion | Stat changes |
|:---|---:|
| Sylvara | Base HP 144 → 140 |
| Rhogar | Base HP 146 → 132, HP growth levels 8 → 9 |
| Vhalrik | Base HP 82 → 77 |
| Kaelis | Base HP 116 → 114, Attack 0.85 → 0.84 |
| Ilyrien | Base HP 136 → 127 |

Rhogar led in first clears and kills. Lower opening HP and one extra +16 HP level preserve his later durability. Vhalrik led in survival and bosses per start, so he loses five starting HP and keeps his drain. Kaelis led in DPS, so her attack falls by 0.01 and her base HP by two. Ilyrien’s high conversion of boss arrivals justified trimming opening HP, although she still has the shortest median life. Sylvara had the lowest initial Weight but reached the 510 s cap frequently. Her smaller four-HP cut helped bring the roster closer to the 4.1 difficulty anchor. Weapon mechanics, movement and relics remain unchanged.

| Dex | Boss | Tuning |
|:---|---:|---:|
| 10 | Emerald Ridge Hydra | Scale regeneration per second, phases I / II, 0.9% / 1.8% → 0.6% / 1.2% of max HP. |
| 11 | Radiant Archangel | Pursuit ×1 → ×1.3. |
| 37 | Crypt Lich Sovereign | Damage ×1 → ×0.86. Summon HP 80% → 60% of tier. Summon damage ×1 → ×0.68. |
| 63 | Emerald Hydra Monarch | Damage ×1 → ×0.72. |
| 69 | Oakrun Packlord | Damage ×1 → ×0.95. Summon HP 80% → 60% of tier. Summon damage ×1 → ×0.68. |
| 215 | Orsaveth | Pursuit ×1 → ×1.65. |
| 217 | Kharvessa | HP ×1 → ×1.1. Damage ×1 → ×0.88. |
| 218 | Thesmara | Pursuit ×1 → ×1.55. |
| 219 | Velisca | Pursuit ×1 → ×1.5. |
| 220 | Bronnekar | HP ×1 → ×0.9. |
| 221 | Neruvain | Pursuit ×1 → ×1.55. |
| 222 | Dorrunel | Pursuit ×1 → ×1.6. |
| 223 | Maerelle | Pursuit ×1 → ×1.7. |
| 224 | Ulbriss | Damage ×1 → ×0.87. Vat radius 73 → 57, lifetime 12 → 8 s, hit interval 0.85 → 1.55 s and hit coefficient 0.44 → 0.26. |
| 225 | Kezrath | Damage ×1 → ×0.78. |
| 227 | Yseldra | HP ×1 → ×0.94. Pursuit ×1 → ×1.5. |
| 229 | Vorskai | Pursuit ×1 → ×1.65. Stalk target distance at deadline 242 → 150 units. Pursuit after exposure, phases I / II, 0.82 / 0.16 → 1.20 / 1.00 s. |
| 230 | Braskenne | Pursuit ×1 → ×1.6. Ordinary burst allowance ×1 → ×0.86. Rail half-width, regular / loaded, 14 / 22 → 22 / 30 units. |

Scripted boss hits are limited to 62% of max HP after mitigation. Only extreme hits trigger the limit. The existing 45% body-contact ceiling, separate landing formula and uncapped endless-wave scaling remain in effect. In the baseline, 41 live fights had a hit over 62%, including 26 over 65%. No final live hit exceeded 62%.

## Reproduction and checks

The corrected build passed all 44 commands in npm test and the separate npm run check:data check. Browser tests used --headless=new and --mute-audio. All 43 protected files were checked byte-for-byte against ea60660aa145e488c5ecbdd6609c43b1d9da81fe.

Every run starts at level 1 at the origin with a fresh account. The 4.1 controller samples every 8, 5, 2 or 3 ticks for newcomer, intermediate, veteran or deep. The pilot uses real level offers, branches, chests, trades, wards, evolutions, revives and boss items. All movement, loot, collisions, damage, deaths and rewards use the production Game.tick at 15 Hz through tools/m4-harness.mjs. The boss pilot is tools/trial-steering.mjs. Menu choices consume no simulated combat time. Sixteen Node workers ran each scored pass.

Start i uses `(Math.imul(i+1,2654435761)+4100721) >>> 0`. Champion varies fastest in table order, then plains, tides, bog, peaks and wilds, then the four controller profiles. The baseline and final 10k pair indices 0–9,999 with 100 runs in every champion × plane × profile cell. Tuning trials reused those indices. The validation used 10,000–11,999 after selecting the champion stats, giving 20 fresh starts per cell. The supplemental replication used indices 12,000–21,999, restoring 100 fresh runs per cell. All 22,000 start seeds are distinct and disjoint from the 75 shared duel seeds.

During verification the Phase II test detected equal pursuit windows for Vorskai. Restoring a shorter Phase II cooldown preserved the existing test. The matched runs, duel matrix and 2,000 validation seeds were replayed after that correction. Only the corrected results appear here. The supplemental 10,000 seeds were first used on the corrected build.

The scored production starts use no stat overrides, injected XP, forced kills or synthetic loot. Trial configurations and duel builds are excluded from the start aggregates. The JSON records the content version, the 100 champion × plane × controller cells for each run set and SHA-256 digests of the sorted run rows. The external m4-2-balance-10k folder holds balance-runner.mjs, matrix.mjs, observe.mjs and the raw JSONL files.

## Additional outcomes

Deaths by final ring use all starts as the denominator. The four death shares and capped survival sum to 100% before rounding. Chests, boons, swaps, burns and item activations are per start. T3, paired and evolved describe the final build.

**Baseline**

| Champion | Frontier % | Mid % | Outer % | Deep % | Reached 510 s % | Chests | Boons | Items used | Swaps | Burned | T3 % | Paired % | Evolved % |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sylvara | 71.00 | 11.55 | 1.65 | 1.00 | 14.80 | 2.968 | 0.381 | 0.981 | 0.400 | 0.098 | 65.00 | 40.60 | 25.80 |
| Rhogar | 70.85 | 14.60 | 3.70 | 1.15 | 9.70 | 2.896 | 0.418 | 1.076 | 0.441 | 0.085 | 77.05 | 47.35 | 31.05 |
| Vhalrik | 66.85 | 17.40 | 4.05 | 2.05 | 9.65 | 3.146 | 0.426 | 1.105 | 0.436 | 0.093 | 72.60 | 49.85 | 33.10 |
| Kaelis | 69.00 | 12.10 | 4.25 | 2.40 | 12.25 | 3.212 | 0.454 | 1.067 | 0.512 | 0.103 | 72.60 | 44.05 | 31.20 |
| Ilyrien | 71.50 | 10.15 | 3.55 | 0.85 | 13.95 | 2.873 | 0.418 | 1.054 | 0.409 | 0.091 | 46.75 | 38.00 | 29.30 |
| Roster | 69.84 | 13.16 | 3.44 | 1.49 | 12.07 | 3.019 | 0.419 | 1.056 | 0.439 | 0.094 | 66.80 | 43.97 | 30.09 |

**Tuned**

| Champion | Frontier % | Mid % | Outer % | Deep % | Reached 510 s % | Chests | Boons | Items used | Swaps | Burned | T3 % | Paired % | Evolved % |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sylvara | 71.05 | 11.40 | 2.10 | 0.85 | 14.60 | 2.969 | 0.370 | 0.973 | 0.380 | 0.092 | 63.30 | 40.30 | 25.70 |
| Rhogar | 72.50 | 13.45 | 3.30 | 0.95 | 9.80 | 2.683 | 0.376 | 0.972 | 0.387 | 0.080 | 73.75 | 44.30 | 27.45 |
| Vhalrik | 68.05 | 16.95 | 4.15 | 2.20 | 8.65 | 3.005 | 0.360 | 0.996 | 0.402 | 0.086 | 70.85 | 46.90 | 30.40 |
| Kaelis | 69.50 | 12.95 | 3.80 | 1.75 | 12.00 | 3.114 | 0.477 | 1.006 | 0.482 | 0.110 | 72.95 | 42.20 | 28.55 |
| Ilyrien | 73.00 | 10.35 | 2.95 | 0.75 | 12.95 | 2.827 | 0.411 | 1.033 | 0.392 | 0.100 | 45.40 | 37.55 | 28.80 |
| Roster | 70.82 | 13.02 | 3.26 | 1.30 | 11.60 | 2.920 | 0.399 | 0.996 | 0.408 | 0.093 | 65.25 | 42.25 | 28.18 |

## Tuned results by plane and controller

| Plane | n | Mean s | Median s | Bosses | Clear % | Boss kills / arrivals % | Mini | Kills | Level | 180 s % | DPS |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| plains | 2000 | 308.3 | 322.7 | 2.138 | 71.45 | 77.90 | 5.48 | 709.5 | 16.97 | 68.30 | 1325.1 |
| tides | 2000 | 188.9 | 120.0 | 0.950 | 36.30 | 63.40 | 2.35 | 394.9 | 10.93 | 34.90 | 489.8 |
| bog | 2000 | 99.6 | 55.7 | 0.364 | 13.90 | 66.76 | 0.86 | 210.9 | 7.00 | 12.70 | 235.5 |
| peaks | 2000 | 94.1 | 55.7 | 0.319 | 11.80 | 65.84 | 0.75 | 171.1 | 6.39 | 10.70 | 210.5 |
| wilds | 2000 | 215.4 | 118.7 | 1.210 | 42.20 | 70.38 | 1.30 | 439.3 | 11.36 | 41.20 | 439.4 |

| Profile | n | Mean s | Median s | Bosses | Clear % | Boss kills / arrivals % | Mini | Kills | Level | 180 s % | DPS |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| newcomer | 2500 | 142.0 | 74.5 | 0.673 | 25.36 | 67.08 | 1.58 | 283.5 | 8.61 | 23.88 | 284.0 |
| intermediate | 2500 | 192.3 | 107.3 | 1.089 | 38.36 | 71.65 | 2.27 | 412.8 | 11.02 | 36.72 | 549.5 |
| veteran | 2500 | 191.8 | 100.2 | 1.080 | 37.56 | 72.53 | 2.16 | 409.2 | 10.99 | 36.32 | 596.5 |
| deep | 2500 | 199.0 | 116.2 | 1.143 | 39.24 | 72.26 | 2.58 | 435.1 | 11.50 | 37.32 | 730.3 |
