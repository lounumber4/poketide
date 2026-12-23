# ManaTide 2.0 Phase 6A difficulty calibration

The reference is Louie’s [t69u preset](LOUIE-DEV-PRESET.json) applied to `ec37a3696d03e8f0182de65bdcc70f58d3393e6f`. The stock and preset comparisons both run the scripts from that commit. The new baseline lives in game data and combat rules. All 14 Dev Mode controls start at 1× on a clean session. Importing t69u into the new baseline would apply another round of scaling.

**Across 50 matched seeds, the preset and new defaults each produced 44 deaths, four wins and two timeouts.** The new mean run lasted 7.85 seconds longer. Level 2 arrived within 0.09 seconds of target. The first boss took 3.24 seconds longer to kill among successful attempts.

## Comparison

Times and levels are means. Parentheses give the number of runs that actually reached each milestone. Depth rows give **HP / damage / XP / spawn rate** multipliers, in that order. A step is 2,500 world units from the center. The HUD starts at Depth 1.

| Metric | Live `ec37a369` stock 1× | Live `ec37a369` + Louie | `manatide-2` defaults 1× |
|---|---:|---:|---:|
| Seconds to level 2 (n) | 1.85 (50) | 8.26 (50) | 8.35 (50) |
| Seconds to level 4 (n) | 10.85 (50) | 27.75 (39) | 28.21 (44) |
| Seconds to level 8 (n) | 54.42 (50) | 134.54 (19) | 139.99 (21) |
| Seconds to level 10 (n) | 90.51 (49) | 137.56 (18) | 140.74 (21) |
| Level at 3 min (n) | 13.32 (47) | 13.05 (19) | 13.30 (20) |
| Level at 6 min (n) | 18.38 (34) | 18.14 (7) | 20.00 (9) |
| Level at 10 min (n) | 23.48 (25) | — (0) | — (0) |
| Level at run end or cutoff | 19.58 | 9.76 | 10.42 |
| First chaser HP | 13.60 | 26.52 | 26.52 |
| 10-damage hits to kill | 2 | 3 | 3 |
| Chase speed, units/s | 51.70 | 139.59 | 139.59 |
| Nearby foes, first 90 s | 0.24 | 1.36 | 0.85 |
| Raw contact damage | 4.89 | 6.84 | 7.09 |
| Boss warning interval, s | 180.00 | 97.30 | 97.30 |
| Boss warnings per run | 2.24 | 1.58 | 1.52 |
| First boss strike damage | 21.76 | 59.83 | 59.83 |
| Landing, % of max HP | 60% | 165% | 60% |
| First boss XP with bonus | 375 | 1,125 | 1,125 |
| First boss kill time, s (n) | 29.68 (33) | 35.24 (18) | 38.48 (21) |
| Depth steps 0 | 0.85/0.85/0.72/0.90 | 0.85/0.85/0.72/0.90 | 0.85/0.85/0.72/0.90 |
| Depth steps 4.5 | 1.18/1.15/1.30/1.12 | 1.84/1.75/1.56/1.12 | 1.66/1.39/1.56/1.24 |
| Depth steps 9.5 | 1.55/1.45/1.95/1.30 | 2.95/2.65/2.50/1.30 | 2.66/2.09/2.50/1.54 |
| Depth steps 16 | 2.05/1.85/2.75/1.48 | 4.45/3.85/3.66/1.48 | 4.09/3.13/3.66/1.80 |
| Peak Depth reached | 3.96 | 2.08 | 1.40 |
| Kills per run | 1,231.16 | 326.46 | 378.84 |
| Fresh duration, s (25) | 360.61 | 73.64 | 69.06 |
| Veteran duration, s (25) | 546.97 | 286.66 | 306.94 |
| Overall duration, s (50) | 453.79 | 180.15 | 188.00 |
| Deaths / wins / timeouts / active at cutoff | 25 / 0 / 0 / 25 | 44 / 4 / 2 / 0 | 44 / 4 / 2 / 0 |

The fifth warning moves from 900 seconds in stock to 486.49 seconds with t69u and 486.50 seconds in Phase 6A. Both faster schedules end by about 546.5 seconds including the last minute of grace. No runs remain to measure at ten minutes. The stock arm stops at the ten-minute measurement, before it can win. Earlier deaths and victories are excluded from subsequent level samples.

## What changed

- **Opening pace.** Wave HP and movement start at 1.95× and 2.70× live stock. Player movement gains 5%. Regular XP uses 0.25× live stock, replacing Phase 1’s 0.50×. The first boss grants 900 XP plus ten 22.5 XP drops. The existing lock still banks pickups and defers choices until combat clears.
- **Contact and range.** Regular collisions retain Phase 1’s 1.45× modifier, 45% maximum HP cap and 0.55 second guard. A normal melee pursuer recoils and briefly staggers on a successful collision. Ranged enemies use the underlying damage values with locked aim, faster arrows and formation support. This keeps pressure at range while allowing a player to break contact.
- **Bosses.** Five warnings are spaced 97.3 seconds apart. Boss damage is 2.75× live stock and XP is 3×. Boss contact skips the regular 1.45× bonus. The three-second landing warning retains a 60% maximum HP impact. The live preset applied its boss slider to this separate percentage hit, producing 165% before mitigation. The new baseline reserves that multiplier for combat. The 1.5 second exposure after a big attack gives players a chance to close in and deal 50% extra damage.
- **Depth.** XP gains above the center match the preset to two decimals, then grow by 0.232 per step beyond 16. Phase 1’s stronger spawn curve and the additional damage for being under level remain. Keeping the Phase 1 HP and damage curves accommodates those pressures, formation attacks and environmental hazards. The depth probes measure the curves directly. Short circular runs rarely reached the outer rings.
- **Champion durability.** The five signature champions gain 16 base HP per level from levels 2 through 9, up to 128. This supplies early durability as their signatures evolve. Rhogar’s contact reduction moves from 28% to 60% and breath damage from 10 to 15 per pulse to account for time spent facing enemies at close range.

## Survival and remaining differences

The scripted player died on all 25 fresh starts in both faster arms. On fully upgraded profiles, each arm recorded 19 deaths, four victories and two timeouts. In Phase 6A the fresh starts averaged 4.58 seconds less survival and the veteran starts averaged 20.28 seconds more. Fewer foes crowded the immediate area despite identical chase speed. This measure misses archers holding range and committed lanes. Six-minute survivors averaged 1.86 more levels in the new build, with just nine samples against seven. Twenty-one of the 50 new runs evolved. These are automated comparisons with a simple steering policy. They cannot predict an individual player’s success rate.

### Rhogar and the Phase 4 replay

Seed 317 on the Plains uses the original Phase 4 defensive upgrades (HP, defense and regeneration) and orbit. **None of the five reached 240 seconds in this replay.** Rhogar reached the first boss and died at 122 seconds with 219 kills at level 6. Across the separate ten matched red runs he averaged 169.69 seconds versus 140.96 for the preset’s red starter. Neither recorded a win. Short-range survival remains sensitive to positioning.

The 240-second regression check uses a second, fully upgraded Sanctum profile. It keeps Rhogar’s 165-unit orbit and faces the boss through breath pulses. The bow user stands farther back at 180 units. The earlier three-minute browser check also uses veteran upgrades and boss steering. The table separates the two Phase 4 profiles so the veteran result cannot obscure the change in difficulty.

| Champion | Defensive survival, s | Veteran survival, s | Veteran evolution, s | Veteran level | Veteran kills | HP left |
|---|---:|---:|---:|---:|---:|---:|
| Sylvara | 93 | 240 | 128 | 17 | 477 | 170 |
| Rhogar | 122 | 240 | 130 | 17 | 479 | 58 |
| Vhalrik | 159 | 240 | 139 | 17 | 431 | 315 |
| Kaelis | 74 | 240 | 132 | 17 | 457 | 344 |
| Ilyrien | 115 | 240 | 128 | 17 | 461 | 57 |

## Reproduce

Run these commands at the repository root with the reference commit available locally. The simulator reads historical scripts with `git show` and applies the JSON through the reference Dev Mode API. It does not switch branches or use a hosted session. Omit `--rows` for summaries only.

```sh
node tools/sim-m2-p6.mjs stock --rows
node tools/sim-m2-p6.mjs louie --rows
node tools/sim-m2-p6.mjs final --rows
node tools/sim-m2-p4.mjs
node tools/test-m2-p6.mjs
```

Each arm uses seeds 20001–20050 at 60 simulation steps per second. Five starter colors cross five planes and two accounts, fresh and fully upgraded. The live starter IDs 9, 7, 5, 1 and 3 pair with Sylvara, Rhogar, Vhalrik, Kaelis and Ilyrien. Movement follows a circle with a 0.16 eastward bias and heads east during landings. The policy takes the first offered upgrade or relic and accepts available evolutions. Each run ends on death, victory, timeout or 600 simulation seconds. Different kits and attack patterns consume randomness differently even with matched initial seeds.

Nearby pressure samples living enemy bodies intersecting a 100-unit radius once per second for up to 90 seconds, then averages the per-run means. Controlled center probes use a first-wave non-elite chaser, repeated 10-damage hits and an unmitigated body hit. The first boss strike uses 86% of its damage stat. Landing percentages come from the impact rule and slider. Boss XP includes all bonus drops before player bonuses. First boss kill time starts at landing and counts successful kills only.
