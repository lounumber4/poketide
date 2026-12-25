# ManaTide 4.2 boss outliers

## Results

Ulbriss was the largest outlier. Deaths fell from 73.3% to 22.7% in matched duels and from 56.0% to 21.0% in normal play. Across all 30 bosses, the range of duel death rates narrowed from 0.0–73.3% to 6.7–22.7%. The median of the 30 kill-time medians moved from 23.72 to 24.03 seconds.

Flags included duration differences around 20–25%, hits above 60–65% and unusual death or damage rates. We checked extreme results against the other sample, the slot distribution and the source of the largest hit before choosing a change. The 18 species-specific adjustments preserve phase thresholds, move sequences, draw weights, drops and slot schedules. A separate limit applies to exceptional non-endless boss hits.

## Matched duels

Each of the 30 bosses faced all five champions at each of five slots on three seeds per cell, for 75 duels each and 2,250 per pass. The same 75 builds, seeds and starting angles were replayed for every species and both builds. All duels used a common plains arena to remove plane and roster selection effects. This isolates pursuit and casting, but bosses that depend on nearby corpses or ordinary allies are better judged with the live sample alongside it. The schedule and ordinary spawns, hunts and formations were held off as in tools/sim-m4-2-boss-sanity.mjs. Boss summons, marks, hazards, defense, exposure and Phase II ran normally. Each full-health champion began 224 units from the landing site at game time 10 s. The pilot used tools/trial-steering.mjs at 15 Hz with decisions every 8, 5 or 2 ticks. A duel stopped on death, defeat or 180 seconds.

Slots 0–4 use depths 1, 4, 7, 10 and 12 and levels 8, 13, 17, 20 and 23, informed by natural arrivals. The tier 3 signature alternates branches. Each replicate rotates the legal move pool by its index 0–2 and fills open slots. Secondary moves get one upgrade per slot plus one on the first move. Oak Heart is followed by Gate Plate and Gale Spindle (wind-bobbin) as slots increase. From slot 2 each build adds its paired relic. The standard evolution card is taken by replicate 1 from slot 2 and replicate 2 from slot 3. For zero-based hero h, slot s and replicate r, k = h + 5s + 25r. Duel seeds use `(Math.imul(k+1,2654435761)+4200247) >>> 0`. A preliminary 120 s sandbox without evolutions stalled in 19 cases. Both scored matrices use the same longer limit and evolution schedule.

Arrival means the boss spawned. Count a death if the player dies while that boss is alive, regardless of the damage source. Overlaps can contribute to both fights. A clear is a credited defeat. Rates divide by arrivals, with capped fights remaining in the denominator. Times run from landing to defeat for successful kills only. Max hit is the largest individual incoming damage event after mitigation as a percentage of current maximum HP, before overkill clipping, healing or revival. Mean incoming DPS averages each fight’s damage divided by active seconds, with a one-tick floor for same-tick deaths. Pooled DPS divides total damage by total exposure with that same floor. All incoming sources count, including adds, terrain and overlapping bosses.

All paired entries read **before → after**. Tables use creature names from the Bestiary. The JSON also identifies encounter titles and all plane affinities.

| Dex | Boss | Home | Median s | Mean s | Kill % | Death % | Max hit % | Mean DPS |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| 10 | Emerald Ridge Hydra | Wilds | 27.3 → 28.3 | 32.4 → 36.7 | 81.3 → 89.3 | 16.0 → 10.7 | 49.0 → 49.9 | 4.72 → 4.71 |
| 11 | Radiant Archangel | Plains | 28.0 → 26.9 | 28.3 → 26.6 | 97.3 → 89.3 | 2.7 → 10.7 | 52.9 → 53.9 | 4.13 → 5.49 |
| 17 | Crowned Archgriffin | Plains | 28.5 → 28.5 | 29.2 → 29.3 | 89.3 → 89.3 | 10.7 → 10.7 | 56.9 → 58.0 | 7.11 → 7.08 |
| 24 | Azure Sphinx Sovereign | Tides | 23.5 → 23.5 | 23.2 → 23.3 | 84.0 → 84.0 | 16.0 → 16.0 | 51.8 → 53.5 | 4.92 → 4.98 |
| 30 | Cloudwake Djinn | Tides | 23.8 → 24.3 | 24.2 → 24.2 | 82.7 → 82.7 | 17.3 → 17.3 | 49.0 → 49.9 | 6.00 → 5.95 |
| 37 | Crypt Lich Sovereign | Bog | 20.3 → 21.0 | 22.6 → 23.7 | 68.0 → 82.7 | 32.0 → 17.3 | 51.8 → 48.4 | 11.15 → 8.69 |
| 43 | Veilbound Oracle | Bog | 23.6 → 23.7 | 26.8 → 26.8 | 85.3 → 85.3 | 14.7 → 14.7 | 56.9 → 58.0 | 5.78 → 5.91 |
| 50 | Caldera Archdragon | Peaks | 19.9 → 19.9 | 26.5 → 27.0 | 81.3 → 81.3 | 18.7 → 18.7 | 64.8 → 62.0 | 6.44 → 6.43 |
| 56 | Sunforge Phoenix | Peaks | 21.3 → 21.3 | 29.2 → 29.4 | 82.7 → 82.7 | 17.3 → 17.3 | 55.8 → 54.9 | 6.55 → 6.41 |
| 63 | Emerald Hydra Monarch | Wilds | 24.8 → 24.8 | 26.4 → 28.2 | 66.7 → 80.0 | 33.3 → 20.0 | 55.8 → 40.5 | 10.96 → 8.09 |
| 69 | Oakrun Packlord | Wilds | 23.2 → 22.4 | 24.3 → 24.6 | 76.0 → 81.3 | 24.0 → 18.7 | 55.7 → 54.7 | 11.37 → 8.12 |
| 113 | Sidereal Titan | Wanderer | 25.1 → 25.1 | 25.9 → 26.4 | 88.0 → 89.3 | 12.0 → 10.7 | 51.8 → 53.5 | 5.84 → 5.73 |
| 114 | Firmament Titan | Wanderer | 25.7 → 25.7 | 27.4 → 27.6 | 82.7 → 82.7 | 17.3 → 17.3 | 55.8 → 56.2 | 6.84 → 6.84 |
| 215 | Orsaveth | Bog | 21.1 → 21.5 | 25.7 → 26.5 | 94.7 → 92.0 | 5.3 → 8.0 | 46.6 → 49.9 | 2.05 → 5.82 |
| 216 | Senvorel | Tides | 25.7 → 25.7 | 26.9 → 27.0 | 92.0 → 92.0 | 8.0 → 8.0 | 47.9 → 49.5 | 3.69 → 3.61 |
| 217 | Kharvessa | Peaks | 19.1 → 20.5 | 28.3 → 30.3 | 81.3 → 82.7 | 18.7 → 17.3 | 55.8 → 49.5 | 6.08 → 6.03 |
| 218 | Thesmara | Wilds | 24.9 → 24.9 | 29.6 → 27.9 | 96.0 → 86.7 | 4.0 → 13.3 | 51.6 → 47.2 | 2.95 → 6.76 |
| 219 | Velisca | Tides | 22.3 → 21.9 | 24.8 → 23.0 | 98.7 → 88.0 | 1.3 → 12.0 | 51.8 → 53.5 | 2.30 → 6.09 |
| 220 | Bronnekar | Plains | 29.8 → 27.6 | 27.9 → 27.3 | 84.0 → 85.3 | 16.0 → 14.7 | 49.0 → 50.1 | 6.56 → 6.23 |
| 221 | Neruvain | Wanderer | 22.9 → 23.1 | 27.0 → 26.8 | 97.3 → 90.7 | 2.7 → 9.3 | 49.2 → 47.6 | 3.12 → 7.34 |
| 222 | Dorrunel | Wilds | 27.7 → 27.5 | 32.4 → 30.0 | 98.7 → 86.7 | 1.3 → 13.3 | 51.6 → 49.9 | 2.53 → 6.44 |
| 223 | Maerelle | Plains | 27.2 → 26.4 | 27.4 → 26.5 | 98.7 → 90.7 | 1.3 → 9.3 | 45.0 → 47.2 | 2.03 → 7.15 |
| 224 | Ulbriss | Bog | 20.6 → 20.9 | 19.9 → 22.0 | 26.7 → 77.3 | 73.3 → 22.7 | 45.0 → 43.4 | 17.22 → 7.82 |
| 225 | Kezrath | Bog | 20.3 → 21.0 | 21.6 → 22.4 | 73.3 → 80.0 | 26.7 → 20.0 | 56.9 → 45.2 | 8.90 → 7.14 |
| 226 | Rillovar | Tides | 23.7 → 23.8 | 23.8 → 23.9 | 80.0 → 80.0 | 20.0 → 20.0 | 49.0 → 49.9 | 7.42 → 7.36 |
| 227 | Yseldra | Plains | 29.6 → 27.5 | 28.3 → 26.1 | 94.7 → 88.0 | 5.3 → 12.0 | 52.9 → 53.5 | 3.88 → 6.69 |
| 228 | Pellithorn | Wanderer | 24.4 → 24.4 | 25.8 → 25.8 | 92.0 → 92.0 | 8.0 → 8.0 | 55.8 → 56.2 | 5.08 → 4.97 |
| 229 | Vorskai | Peaks | 21.6 → 22.7 | 41.0 → 38.2 | 100.0 → 90.7 | 0.0 → 9.3 | 49.0 → 47.2 | 1.68 → 4.96 |
| 230 | Braskenne | Peaks | 19.9 → 22.1 | 31.5 → 33.5 | 98.7 → 93.3 | 1.3 → 6.7 | 47.9 → 45.0 | 1.53 → 5.14 |
| 231 | Othruun | Wanderer | 26.6 → 26.7 | 29.1 → 29.4 | 90.7 → 89.3 | 9.3 → 10.7 | 45.0 → 45.0 | 5.84 → 5.90 |

### Distributions of per-boss duel results

Every boss has equal weight. Q1 through Q3 give the interquartile range. Quantiles interpolate linearly between the sorted observations at index (n − 1) × p.

**Baseline**

| Across 30 bosses | Median | Q1 | Q3 | Min | Max |
|:---|---:|---:|---:|---:|---:|
| Median kill s | 23.72 | 21.40 | 26.34 | 19.13 | 29.80 |
| Mean kill s | 26.97 | 25.04 | 28.94 | 19.89 | 41.02 |
| Kills % | 86.67 | 81.33 | 95.67 | 26.67 | 100.00 |
| Deaths % | 13.33 | 4.33 | 18.33 | 0.00 | 73.33 |
| Peak hit % | 51.80 | 48.96 | 55.80 | 45.00 | 64.81 |
| Mean DPS taken | 5.81 | 3.26 | 6.77 | 1.53 | 17.22 |
| Pooled DPS taken | 4.70 | 2.91 | 5.52 | 1.19 | 15.42 |

**Tuned**

| Across 30 bosses | Median | Q1 | Q3 | Min | Max |
|:---|---:|---:|---:|---:|---:|
| Median kill s | 24.03 | 21.92 | 26.24 | 19.93 | 28.53 |
| Mean kill s | 26.81 | 24.92 | 29.00 | 22.00 | 38.22 |
| Kills % | 86.67 | 82.67 | 89.33 | 77.33 | 93.33 |
| Deaths % | 13.33 | 10.67 | 17.33 | 6.67 | 22.67 |
| Peak hit % | 49.87 | 47.31 | 53.83 | 40.49 | 62.00 |
| Mean DPS taken | 6.32 | 5.75 | 7.13 | 3.61 | 8.69 |
| Pooled DPS taken | 4.70 | 3.95 | 5.51 | 2.89 | 7.70 |

A timed-out fight is neither a clear nor a death. Before tuning, #10 had two timeouts and all other bosses had none. The 2,250 tuned duels produced 1,939 kills, 311 deaths and no timeouts. The tuned kill-time medians range from 19.9 to 28.5 s. The longest is 18.7% above the median.

## Live starts

Across 10,000 starts per build there were 14,792 and 13,987 arrivals. Of the 13,987 tuned arrivals, 9,964 ended in kills, 2,868 in player deaths and 1,155 at the time limit. The stop at 510 s falls about 20.5 s after the last scheduled landing. Othruun appears only in slot 4. The pilot recorded just one kill in 274 baseline arrivals, too few to infer a typical kill time. Censored fights are counted separately below.

| Slot | Baseline arrivals | Tuned arrivals | Capped B → A | Median kill s B → A | Deaths % B → A |
|:---|---:|---:|---:|---:|---:|
| 0 | 5072 | 4887 | 0 → 0 | 27.7 → 27.8 | 26.7 → 28.1 |
| 1 | 3423 | 3213 | 0 → 0 | 25.5 → 25.6 | 12.0 → 12.1 |
| 2 | 2806 | 2614 | 0 → 3 | 27.9 → 28.0 | 15.0 → 13.3 |
| 3 | 2143 | 1999 | 9 → 12 | 37.8 → 37.6 | 32.1 → 32.2 |
| 4 | 1348 | 1274 | 1195 → 1140 | 17.7 → 14.4 | 10.5 → 8.9 |

At the first landing in the baseline, 13% of entrants died during Cloudwake Djinn fights on plains, compared with 51% on tides. Maerelle enters only on plains. Comparing the Veilbound Oracle, Sunforge Phoenix or Senvorel against the unadjusted live roster would conflate terrain and kit. Their matched duel deaths were within or close to the main group, so their regular attacks stay unchanged. The two titans’ long live kills also reflect late slots. Crowned Archgriffin was just over 20% slower than the baseline duel median, but its live median was within 5% after accounting for slots. Rillovar’s longer live fights had a 23.7 s counterpart in isolation, right at the duel median. Neither needed a general HP cut.

The JSON includes differences from the 30-boss median in each sample. It also reports the median of each live kill time divided by the median for its slot. Excess deaths and kills subtract the corresponding pooled rates weighted by each boss’s arrival counts in each slot. Plane and player build can still differ. Small live samples and the 15 fights per isolated slot warrant caution.

| Dex | Boss | Home | Median s | Mean s | Kill % | Death % | Max hit % | Mean DPS |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| 10 | Emerald Ridge Hydra | Wilds | 28.8 → 28.6 | 34.9 → 35.1 | 81.6 → 81.7 | 18.4 → 18.0 | 57.8 → 49.8 | 7.55 → 7.08 |
| 11 | Radiant Archangel | Plains | 30.7 → 31.9 | 34.7 → 35.3 | 86.4 → 85.0 | 13.4 → 14.7 | 128.5 → 62.0 | 8.28 → 9.46 |
| 17 | Crowned Archgriffin | Plains | 28.4 → 28.3 | 29.0 → 29.1 | 82.6 → 82.3 | 17.4 → 17.7 | 74.0 → 56.5 | 5.93 → 5.99 |
| 24 | Azure Sphinx Sovereign | Tides | 31.6 → 30.5 | 34.4 → 34.4 | 75.4 → 77.0 | 24.6 → 23.0 | 70.4 → 62.0 | 10.68 → 10.50 |
| 30 | Cloudwake Djinn | Tides | 26.7 → 26.5 | 27.4 → 27.3 | 77.2 → 77.3 | 22.8 → 22.7 | 65.5 → 45.0 | 6.70 → 6.71 |
| 37 | Crypt Lich Sovereign | Bog | 31.0 → 31.5 | 34.1 → 36.3 | 58.2 → 69.9 | 41.8 → 30.1 | 61.5 → 54.2 | 14.86 → 17.15 |
| 43 | Veilbound Oracle | Bog | 26.2 → 26.8 | 29.2 → 29.7 | 66.7 → 65.6 | 33.3 → 34.4 | 54.1 → 59.4 | 6.99 → 6.69 |
| 50 | Caldera Archdragon | Peaks | 26.2 → 29.8 | 30.9 → 35.1 | 70.8 → 77.9 | 29.2 → 22.1 | 64.6 → 62.0 | 12.74 → 12.19 |
| 56 | Sunforge Phoenix | Peaks | 25.3 → 26.0 | 30.1 → 30.6 | 63.6 → 67.2 | 36.4 → 32.8 | 42.3 → 45.4 | 7.52 → 7.43 |
| 63 | Emerald Hydra Monarch | Wilds | 31.0 → 28.3 | 37.8 → 36.9 | 52.6 → 66.5 | 47.4 → 32.9 | 59.3 → 49.9 | 16.36 → 12.65 |
| 69 | Oakrun Packlord | Wilds | 26.7 → 27.2 | 29.2 → 29.9 | 72.1 → 76.1 | 27.9 → 23.9 | 47.2 → 43.0 | 6.46 → 5.70 |
| 113 | Sidereal Titan | Wanderer | 39.1 → 38.7 | 42.1 → 40.8 | 25.0 → 25.2 | 19.0 → 16.9 | 83.9 → 62.0 | 12.25 → 16.05 |
| 114 | Firmament Titan | Wanderer | 38.3 → 38.4 | 42.2 → 41.9 | 22.3 → 24.3 | 22.2 → 21.7 | 121.6 → 62.0 | 13.06 → 12.28 |
| 215 | Orsaveth | Bog | 27.4 → 26.9 | 29.9 → 31.7 | 87.5 → 76.3 | 12.5 → 23.7 | 49.3 → 62.0 | 6.76 → 18.24 |
| 216 | Senvorel | Tides | 29.6 → 29.6 | 31.4 → 31.6 | 68.4 → 70.1 | 31.6 → 29.9 | 38.4 → 38.1 | 6.25 → 5.95 |
| 217 | Kharvessa | Peaks | 26.7 → 23.9 | 27.1 → 27.2 | 69.4 → 87.5 | 30.6 → 12.5 | 58.5 → 49.8 | 15.27 → 12.37 |
| 218 | Thesmara | Wilds | 27.7 → 27.7 | 30.8 → 31.1 | 89.7 → 83.5 | 10.3 → 16.4 | 33.7 → 35.7 | 3.39 → 4.64 |
| 219 | Velisca | Tides | 25.9 → 26.4 | 27.4 → 27.5 | 84.6 → 77.0 | 15.4 → 23.0 | 62.1 → 45.0 | 4.35 → 6.46 |
| 220 | Bronnekar | Plains | 28.0 → 28.0 | 32.4 → 31.7 | 82.6 → 85.9 | 17.2 → 13.9 | 85.1 → 62.0 | 8.80 → 8.83 |
| 221 | Neruvain | Wanderer | 30.9 → 31.0 | 35.7 → 34.7 | 87.5 → 78.5 | 12.1 → 20.9 | 54.5 → 59.4 | 7.79 → 10.86 |
| 222 | Dorrunel | Wilds | 28.1 → 28.8 | 34.3 → 36.5 | 90.6 → 79.2 | 7.8 → 19.5 | 50.9 → 47.7 | 5.09 → 13.05 |
| 223 | Maerelle | Plains | 27.0 → 26.7 | 27.7 → 27.5 | 95.5 → 91.6 | 4.5 → 8.4 | 31.5 → 44.8 | 3.69 → 4.66 |
| 224 | Ulbriss | Bog | 23.7 → 23.9 | 24.5 → 25.8 | 44.0 → 79.0 | 56.0 → 21.0 | 40.4 → 45.0 | 16.36 → 7.99 |
| 225 | Kezrath | Bog | 28.3 → 30.7 | 30.2 → 37.5 | 67.3 → 77.8 | 32.7 → 22.2 | 63.1 → 47.8 | 11.55 → 13.67 |
| 226 | Rillovar | Tides | 35.5 → 34.6 | 38.2 → 36.5 | 70.6 → 68.5 | 29.4 → 31.5 | 58.7 → 55.8 | 11.76 → 11.08 |
| 227 | Yseldra | Plains | 27.6 → 27.2 | 31.3 → 29.9 | 91.2 → 87.7 | 8.8 → 12.3 | 87.2 → 61.1 | 7.19 → 8.63 |
| 228 | Pellithorn | Wanderer | 26.9 → 27.7 | 31.1 → 31.0 | 85.9 → 85.9 | 14.0 → 13.9 | 63.9 → 62.0 | 7.80 → 7.70 |
| 229 | Vorskai | Peaks | 30.7 → 28.9 | 35.2 → 34.6 | 84.3 → 73.2 | 15.7 → 26.3 | 70.6 → 38.7 | 2.83 → 6.19 |
| 230 | Braskenne | Peaks | 22.3 → 29.9 | 26.4 → 34.2 | 88.7 → 83.3 | 11.3 → 13.3 | 54.0 → 49.0 | 48.50 → 11.49 |
| 231 | Othruun | Wanderer | 13.9 → 13.9 | 13.9 → 14.3 | 0.4 → 1.9 | 9.9 → 8.2 | 55.1 → 54.0 | 13.78 → 12.13 |

### Counts and exposure

Very short fights can dominate the arithmetic mean of individual DPS. Braskenne’s high baseline mean includes a lethal landing with less than one tick of elapsed time. Check pooled DPS and the isolated results before attributing that spike to the foundry.

| Dex | Boss | Home | Arrivals | Kills | Deaths | Capped | Pooled DPS |
|:---|---:|---:|---:|---:|---:|---:|---:|
| 10 | Emerald Ridge Hydra | Wilds | 478 → 427 | 390 → 349 | 88 → 77 | 0 → 1 | 6.40 → 6.23 |
| 11 | Radiant Archangel | Plains | 484 → 428 | 418 → 364 | 65 → 63 | 1 → 1 | 7.28 → 7.02 |
| 17 | Crowned Archgriffin | Plains | 1639 → 1576 | 1353 → 1297 | 286 → 279 | 0 → 0 | 5.53 → 5.49 |
| 24 | Azure Sphinx Sovereign | Tides | 451 → 421 | 340 → 324 | 111 → 97 | 0 → 0 | 9.49 → 9.14 |
| 30 | Cloudwake Djinn | Tides | 1533 → 1399 | 1184 → 1081 | 349 → 318 | 0 → 0 | 6.33 → 6.23 |
| 37 | Crypt Lich Sovereign | Bog | 146 → 146 | 85 → 102 | 61 → 44 | 0 → 0 | 12.26 → 10.41 |
| 43 | Veilbound Oracle | Bog | 849 → 836 | 566 → 548 | 283 → 288 | 0 → 0 | 6.39 → 6.16 |
| 50 | Caldera Archdragon | Peaks | 65 → 68 | 46 → 53 | 19 → 15 | 0 → 0 | 11.17 → 10.50 |
| 56 | Sunforge Phoenix | Peaks | 525 → 519 | 334 → 349 | 191 → 170 | 0 → 0 | 6.22 → 6.19 |
| 63 | Emerald Hydra Monarch | Wilds | 213 → 173 | 112 → 115 | 101 → 57 | 0 → 1 | 11.88 → 9.81 |
| 69 | Oakrun Packlord | Wilds | 860 → 799 | 620 → 608 | 240 → 191 | 0 → 0 | 5.67 → 4.94 |
| 113 | Sidereal Titan | Wanderer | 843 → 815 | 211 → 205 | 160 → 138 | 472 → 472 | 10.29 → 10.65 |
| 114 | Firmament Titan | Wanderer | 864 → 794 | 193 → 193 | 192 → 172 | 479 → 429 | 10.96 → 10.63 |
| 215 | Orsaveth | Bog | 40 → 38 | 35 → 29 | 5 → 9 | 0 → 0 | 6.21 → 10.73 |
| 216 | Senvorel | Tides | 598 → 575 | 409 → 403 | 189 → 172 | 0 → 0 | 5.63 → 5.14 |
| 217 | Kharvessa | Peaks | 36 → 32 | 25 → 28 | 11 → 4 | 0 → 0 | 13.40 → 11.57 |
| 218 | Thesmara | Wilds | 716 → 695 | 642 → 580 | 74 → 114 | 0 → 1 | 2.93 → 3.57 |
| 219 | Velisca | Tides | 547 → 512 | 463 → 394 | 84 → 118 | 0 → 0 | 4.34 → 5.75 |
| 220 | Bronnekar | Plains | 551 → 497 | 455 → 427 | 95 → 69 | 1 → 1 | 8.48 → 8.16 |
| 221 | Neruvain | Wanderer | 305 → 358 | 267 → 281 | 37 → 75 | 1 → 2 | 7.09 → 7.90 |
| 222 | Dorrunel | Wilds | 180 → 149 | 163 → 118 | 14 → 29 | 3 → 2 | 4.77 → 7.47 |
| 223 | Maerelle | Plains | 792 → 788 | 756 → 722 | 36 → 66 | 0 → 0 | 3.48 → 4.05 |
| 224 | Ulbriss | Bog | 91 → 105 | 40 → 83 | 51 → 22 | 0 → 0 | 15.07 → 7.95 |
| 225 | Kezrath | Bog | 49 → 45 | 33 → 35 | 16 → 10 | 0 → 0 | 10.65 → 11.76 |
| 226 | Rillovar | Tides | 153 → 124 | 108 → 85 | 45 → 39 | 0 → 0 | 10.62 → 10.50 |
| 227 | Yseldra | Plains | 520 → 519 | 474 → 455 | 46 → 64 | 0 → 0 | 6.83 → 6.73 |
| 228 | Pellithorn | Wanderer | 708 → 660 | 608 → 567 | 99 → 92 | 1 → 1 | 7.20 → 7.13 |
| 229 | Vorskai | Peaks | 229 → 190 | 193 → 139 | 36 → 50 | 0 → 1 | 2.84 → 4.30 |
| 230 | Braskenne | Peaks | 53 → 30 | 47 → 25 | 6 → 4 | 0 → 1 | 5.65 → 9.32 |
| 231 | Othruun | Wanderer | 274 → 269 | 1 → 5 | 27 → 22 | 246 → 242 | 10.41 → 10.44 |

### Distributions of live results

**Baseline**

| Across 30 bosses | Median | Q1 | Q3 | Min | Max |
|:---|---:|---:|---:|---:|---:|
| Median kill s | 27.87 | 26.71 | 30.72 | 13.93 | 39.07 |
| Mean kill s | 31.00 | 29.03 | 34.60 | 13.93 | 42.24 |
| Kills % | 76.31 | 66.84 | 86.24 | 0.36 | 95.45 |
| Deaths % | 18.69 | 12.73 | 30.27 | 4.55 | 56.04 |
| Peak hit % | 58.99 | 51.65 | 69.20 | 31.53 | 128.46 |
| Mean DPS taken | 7.79 | 6.52 | 12.62 | 2.83 | 48.50 |
| Pooled DPS taken | 6.96 | 5.65 | 10.57 | 2.84 | 15.07 |

**Tuned**

| Across 30 bosses | Median | Q1 | Q3 | Min | Max |
|:---|---:|---:|---:|---:|---:|
| Median kill s | 28.33 | 26.82 | 30.33 | 13.93 | 38.73 |
| Mean kill s | 31.74 | 29.73 | 35.26 | 14.32 | 41.93 |
| Kills % | 77.52 | 69.92 | 83.07 | 1.86 | 91.62 |
| Deaths % | 21.31 | 15.14 | 23.85 | 8.18 | 34.45 |
| Peak hit % | 51.98 | 45.10 | 61.77 | 35.74 | 62.00 |
| Mean DPS taken | 9.15 | 6.69 | 12.26 | 4.64 | 18.24 |
| Pooled DPS taken | 7.69 | 6.17 | 10.43 | 3.57 | 11.76 |

## Outliers and changes

Pursuit multiplies eligible in-range walking speed at distances up to 390 units. Longer catch-up moves, planted attacks and exposed windows retain their original movement rules. HP and damage multipliers apply at spawn after the usual slot and depth scaling.

Scripted boss hits are limited to 62% of max HP after mitigation. Only extreme hits trigger the limit. The existing 45% body-contact ceiling, separate landing formula and uncapped endless-wave scaling remain in effect. In the baseline, 41 live fights had a hit over 62%, including 26 over 65%. No final live hit exceeded 62%.

Baseline live encounters with a peak hit above 65% involved #11, #17, #24, #30, #113, #114, #220, #227, #229. Where large individual hits were the only issue, ordinary attacks remain unchanged.

**#10 Emerald Ridge Hydra.** Two of the 75 duels were still running at 180 s, the only timeouts in the matrix. Lower the healing on scales to help builds with low sustained damage finish. Scale regeneration per second, phases I / II, 0.9% / 1.8% → 0.6% / 1.2% of max HP.

**#11 Radiant Archangel.** 97.3% duel clears but isolated severe hits in live play. Increase pressure between casts. Pursuit ×1 → ×1.3.

**#37 Crypt Lich Sovereign.** 32% duel deaths and 41.8% live deaths. The summons and mire overlap. Damage ×1 → ×0.86. Summon HP 80% → 60% of tier. Summon damage ×1 → ×0.68.

**#63 Emerald Hydra Monarch.** 33.3% duel deaths and 47.4% live deaths. Slam and successive quakes can stack pressure. Damage ×1 → ×0.72.

**#69 Oakrun Packlord.** 11.4 duel DPS and 39% live opening deaths. Keep the howl and wolf count. Damage ×1 → ×0.95. Summon HP 80% → 60% of tier. Summon damage ×1 → ×0.68.

**#215 Orsaveth.** 2.1 duel DPS, 94.7% clears and only five deaths in 40 live appearances. The bell needs corpses, so live evidence matters here. Pursuit ×1 → ×1.65.

**#217 Kharvessa.** Fastest duel median at 19.1 s and short live kills for its slot mix. High live damage warrants trading some power for time. HP ×1 → ×1.1. Damage ×1 → ×0.88.

**#218 Thesmara.** 4% duel deaths and 10.3% live deaths. Opening death rate was less than half that of either other wilds boss. Pursuit ×1 → ×1.55.

**#219 Velisca.** One duel death. At the first tides landing, deaths were 23% versus 42–51% for the other three bosses. Pursuit ×1 → ×1.5.

**#220 Bronnekar.** Slowest duel median at 29.8 s, 26% above the roster median. Normal live times argue for a modest cut. HP ×1 → ×0.9.

**#221 Neruvain.** Two duel deaths and only 12.1% live deaths despite being a late wanderer. Pursuit ×1 → ×1.55.

**#222 Dorrunel.** One duel death, 7.8% live deaths and low sustained pressure from the walking cairn. Pursuit ×1 → ×1.6.

**#223 Maerelle.** One duel death and 4.5% live deaths. Even on the safer plains, opening deaths were 4% versus 12–13% for the other two bosses. Pursuit ×1 → ×1.7.

**#224 Ulbriss.** 73.3% duel deaths, 56.0% live deaths and the highest pooled DPS in both. Repeated poison patches dominated the fight. Damage ×1 → ×0.87. Vat radius 73 → 57, lifetime 12 → 8 s, hit interval 0.85 → 1.55 s and hit coefficient 0.44 → 0.26.

**#225 Kezrath.** 26.7% duel deaths and 32.7% live deaths. Reduce the cost of missing a cleave while retaining the return swing. Damage ×1 → ×0.78.

**#227 Yseldra.** 29.6 s duel median and 8.8% live deaths. Long, low-pressure trials need more pursuit and a small HP cut. HP ×1 → ×0.94. Pursuit ×1 → ×1.5.

**#229 Vorskai.** Zero duel deaths, a 41.0 s mean kill time and the lowest live pooled DPS. Close more of the gap during the three-second stalk. Pursuit ×1 → ×1.65. Stalk target distance at deadline 242 → 150 units. Pursuit after exposure, phases I / II, 0.82 / 0.16 → 1.20 / 1.00 s.

**#230 Braskenne.** One duel death, lowest duel DPS and live kills 26% faster than slot medians. Give the foundry time to assemble. Pursuit ×1 → ×1.6. Ordinary burst allowance ×1 → ×0.86. Rail half-width, regular / loaded, 14 / 22 → 22 / 30 units.

## Remaining variation

The shortest and longest kill times reflect successful builds. A boss that kills slow builds early may have a short kill median. Vorskai can still take a long time for some melee builds. Encounter counts, outcomes, timeouts, slot breakdowns and the source of the largest hit are recorded in [the structured results](balance-42-10k.json). These measurements describe a deterministic controller. Human players may respond differently to attacks.
