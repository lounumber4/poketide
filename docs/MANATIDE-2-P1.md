# ManaTide 2.0 Phase 1 balance check

## Same-seed comparison

The first level-up took 3.82 seconds on average, up from 1.95. All 105 Phase 1 boss encounters banked XP. None opened a level-up or chest during combat.

| Metric | 3ad5da5d | Phase 1 |
| --- | ---: | ---: |
| Mean level at 3 min (survivors) | 13.75 (59) | 11.58 (55) |
| Mean level at 6 min (survivors) | 19.15 (41) | 17.68 (34) |
| Mean level at 10 min (survivors) | 25.16 (25) | 22.62 (13) |
| Mean seconds to level 4 | 11.14 | 18.96 |
| Mean seconds to level 8 | 54.60 | 85.72 |
| Mean seconds to level 10 | 87.58 | 130.92 |
| Contact share of direct HP loss | 52.16% | 65.70% |
| Deaths by 10 min | 35/60 | 47/60 |
| Mean peak Depth (all runs) | 6.12 | 5.32 |
| Highest Depth | 19 | 18 |
| Encounters banking XP | 0/129 | 105/105 |
| Level or chest interruptions | 130 | 0 |

The lower levels persist when counting only seeds alive in both builds. At 3, 6 and 10 minutes the matched means changed from 13.78 to 11.58 (55 pairs), 19.45 to 17.70 (33 pairs) and 25.23 to 22.62 (13 pairs).

**Balance risk.** None of the 30 Phase 1 runs without Sanctum upgrades reached ten minutes, down from seven. With maximum upgrades, 13 survived, down from 18. The scripted player circles, drifts east and runs east during landing warnings. It always takes the first offered upgrade or relic and makes no attempt to dodge individual attacks. Human playtesting should focus on early boss survival with a fresh account.

## Method

Run `node tools/sim-m2-p1.mjs --baseline` and `node tools/sim-m2-p1.mjs` from the repository root. The baseline reads the game scripts directly from the local Git commit. Each command outputs JSON with per-run data and seconds to every level reached.

Both builds use seeds 20001–20060 at 60 simulation steps per second, with all 15 starters, five planes, two movement speeds of outward drift and two upgrade profiles. Runs end at death or ten minutes. Level means and times include only runs reaching the corresponding checkpoint. Contact share is the fraction of total direct HP loss due to body collisions, including bosses and excluding attrition and overkill. An encounter lasts from the first landing warning through the last overlapping boss death. A single encounter can have multiple interruptions.

## Default tuning

- Regular and elite XP is halved before depth and elite bonuses. Boss rewards retain their separate rate. Collection applies the player's XP modifier and the matching Dev Mode multiplier once.
- Every 2,500 units adds one Depth level. HP and damage multipliers start at 0.85 and rise continuously by 0.18/0.12, 0.20/0.14, 0.22/0.16 and 0.24/0.18 per step across the four zones. Spawn multipliers start at 0.90, reach 1.24, 1.54 and 1.80 at 4.5, 9.5 and 16 steps, then approach 2.10. Bosses retain separate spawn stats.
- Enemy hit damage scales by `1 + 0.35 × max(0, Depth − player level)²`. Plane hazards and the fixed boss landing impact remain independent.
- Contact adds 45% damage, capped at 45% of maximum HP per hit after mitigation. The push starts at 175 units/s. Flash lasts 0.12 seconds and protection lasts 0.55 seconds plus Ward.
- The lock includes the three-second landing warning. Chests remain intact, with a 1.4-second hint. Queued choices resolve before the next hostile step. The boss relic keeps its defeat animation.

Run `node tools/test-m2-p1.mjs` for the browser checks. Pass a directory as the first argument to save the five reference screenshots.
