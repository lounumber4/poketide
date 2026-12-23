# ManaTide 2.0 Polish 1

December 23, 2026 · Reference build `4b5b6032` · [Louie’s second preset](LOUIE-DEV-PRESET-2.json)

Across 50 matched starts, the new build averaged **278.91 seconds per run**. The release averaged 188.00 seconds at stock settings and 236.58 seconds with the preset. All 13 new wins came from fully upgraded profiles. Fresh profiles still died in all 25 trials, with mean survival rising from 69.06 to 115.14 seconds.

## Healing

Every boss death immediately restores `min(maxHp − hp, 0.5 × maxHp)`. This runs once per boss before the reward queue, including overlapping bosses, Dev Mode and the final kill. A dead flag or HP at or below zero prevents the heal, including a lethal collision whose reflected damage kills the boss. Fractional HP stays exact. Positive heals display a rounded green number, a ring, sparks and a soft rising chime. Fixed percentage heals bypass relic and plane multipliers.

Each credited non-boss kill rolls once. The probabilities below are absolute per-kill chances. Boss summons with a leader and elites share the better table. Other minions use the regular table. Bosses give the guaranteed heal instead of a heart.

| Heart | Max HP restored | Regular | Elite or boss summon |
|---|---:|---:|---:|
| Small, rose | 8% | 1.20% | 2.00% |
| Medium, crimson | 18% | 0.35% | 1.00% |
| Large, radiant | 35% | 0.08% | 0.30% |
| Any heart | | 1.63% | 3.30% |

The roll hashes the kill index, creature ID and map seed plus 417. It consumes no combat or card randomness. Hearts stay on the ground at full health. While wounded, the XP magnet pulls them from within `215 × pickup` units at 480 units per second. Within 22 units they heal immediately, even during boss fights or landing warnings. They expire after 25 simulation seconds. A separate 12-heart limit evicts the oldest first, preserving XP and its existing overflow behavior. Menu, settlement and restart clear the pickups. The pixel grid scales up on narrow displays and reduced motion disables bobbing.

## Cinderfang Breath

Rhogar evaluates enemy bearings and both angular endpoints of each reachable body. For distance `d`, body radius `r` and reach `R`, a target outside `R + r` is excluded. A body touching the origin intersects every direction. Otherwise add the following angular allowance to half the effective arc.

- If the tangent point is within reach, use `asin(r / d)`.
- If only the tip can reach the disk, use `acos((d² + R² − r²) / (2dR))`.

The best direction intersects the most bodies. Ties favor a boss, then an elite, then the nearer target, then closer alignment with that target. Stable encounter order resolves exact ties. The search uses no random numbers. A normal cast rechecks each pulse. When targets leave mid-cast, the fallback is movement or facing. Without an initial target Rhogar keeps his cooldown available.

Tier 1 has reach 155 and full arc 1.25 radians. Tier 2 widens to 1.75 and Tier 3 extends reach to 240.25. Bellows multiplies arc by 1.35 and reach by 0.85. Furnace Jet multiplies arc by 0.80 and reach by 1.35. Player range applies to reach. Worldfire Maw aims the continuous union of five overlapping cones, sweeping from −0.68 to +0.68 times the effective arc around the chosen center. Each hit uses the individual cone. The flame renderer, facing, burning ground and magma paths follow the cast angles.

## Ult damage and timing

These are base damage values per target before attack, matchup, critical hits and mitigation. Each row lists **T1 / T2 / T3 / evolved**. Craterfall can hit one target three times.

| Champion and Ult | Evolution | Release | Polish 1 |
|---|---|---|---|
| Sylvara · Thorn Enclosure | Heartseeker Bow | 72 / 72 / 72 / 72 | 160 / 200 / 250 / 320 |
| Rhogar · Craterfall, per impact | Worldfire Maw | 36 / 36 / 36 / 36 | 80 / 100 / 125 / 160 |
| Rhogar · three impacts | Worldfire Maw | 108 / 108 / 108 / 108 | 240 / 300 / 375 / 480 |
| Vhalrik · Tithe of Kings | Reaper’s Covenant | 72 / 72 / 72 / 72 | 160 / 200 / 250 / 320 |
| Kaelis · Daybreak Aegis | Oath of the Rising Sun | 72 / 72 / 72 / 72 | 160 / 200 / 250 / 320 |
| Ilyrien · Winter Solstice | Prism of the Still Tide | 72 / 72 / 72 / 72 | 160 / 200 / 250 / 320 |

The release shared one boss burst allowance with ordinary attacks. A volley could consume most of it just before an Ult. Each Ult now has a separate soft cap of 8% boss max HP, split evenly across Craterfall’s three impacts. For budget `B` per impact the boss takes `B × (1 − exp(−incoming / B))`, with the existing 1.5× exposed bonus. This neither consumes nor resets ordinary pressure. The remaining-HP clamp still applies.

The old meter counted 24 kills, or 16 after its upgrade. The new one banks a fraction on each credited hit. With `t` in elapsed combat seconds, the cost is `560 + 12t + 0.036t²`. The Tier 3 Ult card multiplies cost by two thirds, giving 50% more charge for the same damage. The base threshold is 560 at the start, 3,886.4 at three minutes and 9,545.6 at six minutes.

`Enemy.hurt` credits `min(remaining HP, damage after mitigation)` once, before death effects. Charge increases by credited damage divided by the current cost, capped at 100%. Existing progress stays banked as the threshold grows. This includes signatures, secondary weapons, wisps, turrets, relics, reflected hits, burn, poison, boss hits and Ult damage toward the next cast. On-kill blasts earn their own damage. A kill alone, environmental crush, terrain damage and uncredited hits earn nothing. The meter is run-only and starts empty. No saved or synced kill counter needs conversion.

The HUD and build strip show a percentage or **ULT READY**. The HUD includes a charge bar and the pause panel estimates remaining damage. An Ult auto-casts when a target is within 245 units and the previous 0.7-second flare has ended.

## Defaults at 1×

The reference runs `4b5b6032` with the JSON applied through its Dev Mode API. The new game bakes each adjustment into its original calculation, then applies new slider changes relative to that baseline.

| Control | Baked calculation |
|---|---|
| enemyXp | Multiply ordinary and elite XP by 1.3 at collection, after player XP bonuses. Boss shards are separate. |
| enemyHp | Multiply new non-boss HP by 0.7 after depth, elite and opening adjustments, before any tank bonus. Summoner minions inherit their owner’s HP as before. |
| bossDamage | Multiply strikes, shots, contact, poison and landing by 0.9. Landing is now 54% of max HP before defenses. |
| depthStats | Apply 0.95 to the gain above center for enemy HP, enemy damage and boss damage. |
| depthXp | Apply 1.3 to regular XP growth above center, independently of the pickup multiplier. |
| spawnGrowth | Apply 0.4 to the gain above the 0.90 center rate, including the outer easing curve. The new limiting rate is 1.38. |
| gapDamage | Apply 0.8 to the gap term. The resulting multiplier is 1 + 0.28 × max(0, depth level − player level)². |
| contactDamage | Multiply regular and boss body hits by 0.85 before the 45% max-HP cap. Regular contact keeps its additional 1.45 factor. |
| enemyDamage, enemySpeed, bossRate, bossXp, playerSpeed, contactGrace | Remain at 1. No change to the 97.3-second warning interval or 0.55-second base contact guard. |

Depth factors apply after interpolation as `center + (interpolated − center) × factor`. At 16 steps the HP, damage, XP and spawn multipliers are 3.928, 3.016, 4.542 and 1.26. Dev Mode reports the adjusted local and outer slopes. All 14 controls start at 1×. The old local key `manatide_dev_tuning_v1` stays untouched and is ignored. New changes persist under `manatide_dev_tuning_v2`. Manually reapplying the JSON would multiply the new defaults again.

The unrounded comparison matched **440 of 440 values** across ten distances from 0 to 51.25 steps and two roll settings. It covered depth curves, normal and elite stats, boss stats, pickup XP, gap damage, contact, projectiles, landing, hazards, venom and timing. The direct comparison also checked all 20 old Ult combinations. The client version is 0.2.1. The offline list includes the new procedural heart renderer and the updated script and stylesheet URLs.

## Matched simulation

Each arm uses seeds 20001–20050 at 60 steps per second, crossing five champions and five planes with fresh and fully upgraded accounts. The player circles with a 0.16 eastward bias, moves east during landings, takes the first available upgrade or relic and accepts evolutions. Runs stop at death, victory, timeout or 600 seconds. No run reached the cutoff. The arms share starting seeds. Different combat events can consume randomness in different orders.

| Metric | Release stock | Release + preset | Polish 1 |
|---|---:|---:|---:|
| Level at 3 min (runs reaching it) | 13.30 (20) | 13.86 (21) | 13.92 (24) |
| Level at 6 min (runs reaching it) | 20.00 (9) | 20.13 (15) | 20.45 (22) |
| Deaths / wins / timeouts | 44 / 4 / 2 | 42 / 5 / 3 | 36 / 13 / 1 |
| Mean duration, seconds | 188.00 | 236.58 | 278.91 |
| Fresh / veteran duration, seconds | 69.06 / 306.94 | 84.93 / 388.22 | 115.14 / 442.69 |
| Bosses defeated | 53 | 72 | 100 |
| Effective boss heal per kill / per run, HP | 0 / 0 | 0 / 0 | 87.28 / 174.55 |
| Mean Ult casts per run | 20.72 | 26.68 | 39.40 |
| Direct Ult share of all damage | 5.22% | 4.74% | 10.03% |
| Hearts collected, small / medium / large | 0 / 0 / 0 | 0 / 0 / 0 | 253 / 68 / 22 |
| Hearts collected per run | 0 | 0 | 6.86 |

Effective healing excludes overheal. The damage share divides pooled direct Ult damage by pooled player damage. Subsequent status ticks and triggered relic blasts contribute only to the denominator. An Ult hit can charge the next meter immediately, including during the flare.

| Timing in seconds | Release stock | Release + preset | Polish 1 |
|---|---:|---:|---:|
| First cast, runs with a cast | 17.53 (47) | 17.22 (50) | 17.29 (50) |
| Mean completed fill, 0–3 min | 10.47 | 10.29 | 8.26 |
| Mean completed fill, 3–6 min | 7.04 | 7.24 | 6.69 |
| Mean completed fill, 6 min onward | 5.64 | 6.07 | 4.89 |
| Seconds per cast, 0–3 min | 11.42 | 11.17 | 8.85 |
| Seconds per cast, 3–6 min | 7.42 | 7.74 | 7.06 |
| Seconds per cast, 6 min onward | 5.83 | 6.45 | 5.00 |
| Seconds per cast with a living boss | 14.47 | 15.65 | 7.92 |

Fill time runs from start or last cast to full, grouped by completion time. Seconds per cast divides active simulation time by casts in the same window, including partial meters and time waiting for a nearby target. The boss row includes any combat step starting with a living boss. The script is a comparison of gameplay under one steering policy. It does not estimate a human win rate.

## Regression coverage

- The earlier balance, movement, landing, Dev Mode and Phase 1 tests now expect the calibrated slopes, HP, XP, damage and guard math. One Phase 1 input uses 100 raw XP to preserve its 130 XP queue scenario. The bank still pays out exactly once.
- The Dev Mode and Phase 2 storage checks target v2. The new test preloads v1 and checks all 14 sliders in the browser. The standalone verification fixture now allocates a heart list.
- The Phase 3 breath trial adds a third enemy to distinguish two groups of two. Phase 4 moves the wide target farther off-axis because the optimal cone can include the old pair at Tier 1. Phase 4 now checks the faster damage charge, zero kill-only credit and charge from the fired Ult.
- The smoke test uses seed 317 and walks toward remote shards using keyboard input. The previous stationary run timed out with 27 kills and 6.79 XP on Ilyrien. The test still requires real kills, pickups, level-up and selection.
- The Polish 1 test exercises all bosses, simultaneous lethal reflection, actual rendered cone orientation, branches, evolution, disk edges, all Ult stages, damage attribution, all heart sizes and cleanup, six viewport captures, old slider isolation and baseline equality.

## Reproduction

Run from the Polish 1 checkout. The optional test arguments are the screenshot directory and detached reference directory. Browser tests use the loopback fixture, headless mode and muted audio.

```powershell
$logs = Join-Path $env:TEMP 'manatide-polish-1'
$before = Join-Path $logs 'baseline-4b5b6032'
git worktree add --detach "$before" 4b5b6032
node tools/sim-m2-polish-1.mjs stock "$before" --rows
node tools/sim-m2-polish-1.mjs preset "$before" --rows
node tools/sim-m2-polish-1.mjs final --rows
node tools/test-m2-polish-1.mjs "$logs" "$before"
git worktree remove "$before"
npm test
npm run check:data
npm run check:sprites
npm run check:originality
```
