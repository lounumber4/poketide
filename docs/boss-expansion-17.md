# ManaTide 4.2 · Seventeen new sovereigns

All 17 additions are live. The roster grew from 13 to 17 in Batch 1, to 22 in Batch 2, to 26 in Batch 3 and to 30 in Batch 4. The common thread is a decision the runner can make with movement, timing, or target selection. All measurements below use world units and simulation seconds.

## Batch plan

- [x] Batch 1 (4 bosses) · 215–218 · Ash Bell, borrowed time, dragon toll, living hive
- [x] Batch 2 (5 bosses) · 219–223 · decoys, relic wheels, spell chains, terrain, banners
- [x] Batch 3 (4 bosses) · 224–227 · fusion, soul chains, currents, judgment
- [x] Batch 4 (4 bosses) · 228–231 · misdirection, hunt, assembly, gravity

## Roster and encounter audit

The primary home determines the count. Secondary affinities still allow visitors. Each color gets five residents. The two original roaming titans and three new wanderers bring the total to 30. A creature's numeric identity persists across art, Bestiary and combat. IDs 115–214 already belong to 75 regulars and 25 hunters. Keep them out of the summon and Bestiary pools.

| Home | Original | Batch 1 | Batch 2 | Batch 3 | Batch 4 | Total |
|---|---|---|---|---|---|---|
| Sunlit Plains · White | 11, 17 | — | 220, 223 | 227 | — | 5 |
| Sapphire Shoals · Blue | 24, 30 | 216 | 219 | 226 | — | 5 |
| Dreadmire Swamp · Black | 37, 43 | 215 | — | 224, 225 | — | 5 |
| Cinderfang Peaks · Red | 50, 56 | 217 | — | — | 229, 230 | 5 |
| Elderwood Forest · Green | 10, 63, 69 | 218 | 222 | — | — | 5 |
| Wanderers · mixed or colorless | 113, 114 | — | 221 | — | 228, 231 | 5 |

| Original dex and encounter title | Color | Existing attack vocabulary and half-health change | Rare chip |
|---|---|---|---|
| 10 · Keeper of the Briar Pass | Green | Thorn fans, healing scales, then splitting volleys | Briarheart Ward |
| 11 · The Unbroken Halo | White | Crossfire and ally barriers, then hollow impacts and wave | Shattered Halo |
| 17 · Talon of the High Gale | White | Dive and feather lanes, then vortex and chained dives | Galewing Plume |
| 24 · Oracle of the Glass Sea | Blue | Rune beams and frost wave become turning radial shards | Mirrortide Prism |
| 30 · Voice of the Squall | Blue | Predicted lightning and cyclone, then paired falls and relocation | Stormcaller Bell |
| 37 · Warden of the Drowned Court | Black | Summons fresh troops and lays mire, then drains in a moving wave | Sunken Signet |
| 43 · Oracle of the Last Lantern | Black | Draining lance and revolving lights, then ambush and siphon | Wick of Dusk |
| 50 · Furnace of the Deep | Red | Breath lane and bombs, then meteors and scorching annulus | Cinder Crucible |
| 56 · Heart of the Solar Forge | Red | Salvo and burning dive, then a one-time shielded flare | Solar Core |
| 63 · The Walking Earthquake | Green | Slam and venom, then two concentric quakes | Tremor Idol |
| 69 · Fang of the First Hunt | Green | Wolves, fang fan and leap, then pack haste and triple leap | Alpha Fang |
| 113 · The Wandering Axis | Colorless | Parallel rails and pull shots give way to radial beams and shockwave | Compass of Shifting Ley |
| 114 · Bearer of the Last Sky | Colorless | Pillars and star volleys, then drifting circles and resonant waves | Astral Crown |

### How the systems fit

- **Data and rotation.** The authoritative rows live in `content/creatures.json` and `content/bosses.json`. The schema checks budget, affinity, matching spell and phase coverage. `tools/pools.mjs` filters each slot by power band, home or color, then adjacent planes if empty. `tools/build-data.mjs` compiles the regional lists, attacks, translations, atlas metadata, hashes and offline inventory. All seventeen additions are standalone rarity-five entries with singleton ascensions. No starter line changes.
- **Time and Depth.** The chosen plane stays fixed. Depth is one plus the whole number of 2,500-unit bands from the origin. Regular pools change at 1, 4, 7 and 10 with a half-level blend. Depth scales boss stats at landing. Warnings are due at 97.3, 194.6, 291.9, 389.2 and 486.5 seconds before Dev Mode tuning. Endless cycles the five pools every 90 seconds. Every third extra wave includes an echo from two slots ahead. The landing lasts 3 seconds. Dev Mode's **Test a boss** menu uses the same warning at the current difficulty without consuming a scheduled slot.
- **Reading the spec.** Slots count from 1. Batches 2–4 use explicit `bossSlots` in place of the default power band. Each eligible boss has weight 1 except Neruvain, Pellithorn and Othruun, who each have weight 0.5 on all five planes. Scheduled draws and endless echoes use the same weights. The fractions below give the chance per draw in each listed slot. Live bosses can arrive at any Depth. Their listed Depth is a tuning target. Slot 5 gives each original titan a 2/5 chance and Othruun 1/5.
- **Combat.** A signature figure in `boss-encounter.js` checks a reachable exit before allocating strokes. `boss-combat.js` owns locked marks, incoming burst limits, one-way frenzy at 50%, and 1.5 seconds of exposure at +50% incoming damage. The new rites use those same marks. Changing phase cancels pending casts, or waits out committed exposure. The common ceiling is three simultaneous boss marks including arrivals. Fields and summons use simulation time. Regular bodies and new summons respect the existing 120-body spawn guard. At most six live bosses persist in endless play.
- **Defeat and rewards.** The owned Faint strip continues past ordinary enemy retirement. The fall lasts 1.95 seconds or 2.45 for a final slot. `boss-effects.js` layers the new collapse motifs over the shared two pulses. Reduced motion keeps the body and suppresses flying debris. The last active boss releases the reward queue. A credited kill equips one rare in the existing held slot. A new drop replaces a waiting chip. E or tap spends it once. The active effect can finish while another chip waits. Pausing freezes it. Death and restart clear both. All item icons below double as orbiting sigils and use the existing activation sound with a distinct pitch.
- **Limits.** Each batch entry below specifies additional caps. Batch 1 uses one bounded corpse queue and global live caps per summon family across echoes. Adds cannot drop loot, chain kill rewards or feed the queue. Boss death retires owned adds. Native attacks and cosmetic effects remain in the existing bounded systems. New cast sounds use at most two oscillator voices per event with a 160 ms same-event gate. The shared item trace list stops at 36. The four batches share the three-mark pool and skip optional spawns on saturation.

## Batch 1 · Live

### 215 · Orsaveth — Sovereign of the Ash Bell

`orsaveth` · Dreadmire Swamp · Black · tier 5 · Deep, Depth 10+ target · weight 1, slots 3 and 4 at 1/8 and 1/7.

**Inspiration and passive.** A grave sovereign turns the player's victories into her army. During arrival and combat, ordinary credited kills within 420 of her leave pale skulls. The oldest falls out at 24. Remains expire after 18 seconds. Each keeps position, time, species, native role, tier or ring, elite flag, maximum HP and speed. Environmental kills, props, summons, native returnees, hunters and bosses cannot seed the ring. The bell takes priority over swamp guards and innate returns at a claimed site. Death explosions still fire. Killing the last sovereign clears the queue.

**Fight.** Bell of Ash marks a grasp and a pulling lane. Ash Bell lights the latest three remains inside 260 for 2.05 seconds. Step on the mint seal or deal 2.8% of maximum HP after mitigation before the toll. Otherwise, selected bodies rise at their recorded positions every 0.21 seconds. A 0.45-second emergence gives room to step away. Bone Rake crosses two pulling lanes after 1.24 seconds. Phase II opens with five possible raises and a 1.65-second warning. Draw her away before she plants, break the channel or clear the swift bodies first. An empty ring creates no troops.

**Conversion.** Base vitality is 56% of slain maximum HP, clamped to 1.2–3.8% of boss maximum HP and then increased by 5.5% per source tier. Clamp original speed to 85–170. Shambler uses base vitality and 79% speed. Ironbound uses 168% vitality and 56% speed for tanks, shielders or elites. Rusher uses 76% vitality and 118% speed for chargers, jumpers and ranged foes. Reuse the home zombie and armored knight strips under mint skull badges. Six active zombies total. Each successful raise consumes exactly one marker.

**Rare · Ashbell Clapper · 7 s.** A pendulum between two ripples. Queue up to four kills during the effect. Every 0.35 seconds one remembered site bursts for area damage and knockback within 110. Mint echo rings and a 174 Hz chime.

**Art and sound.** A living queen with silver plaits, a towering open crown and an enormous brass skull bell above a violet train. Six skulls fold inward on defeat. A low bronze toll has an uneven upper partial. A falling ping marks interruption.

### 216 · Senvorel — Keeper of Borrowed Hours

`senvorel` · Sapphire Shoals · Blue · tier 4 · Mid, Depth 4+ target · weight 1, slots 1–3 at 1/4, 2/9 and 1/8.

**Inspiration and passive.** A time-sculptor banks one position and HP shard when the hourglass appears. Cutting the dashed tether forfeits both.

**Fight.** Hourglass Cut crosses two ice lanes. Borrow Hour previews two clock faces for 1.15 seconds, then changes local steering for 2.45 seconds. Blue gives 58% speed and gold gives 145%. Cross the tether to dispel both. Otherwise the caster returns to the saved point and restores up to 4% of maximum HP lost since the cast. Minute Hand stamps three freezing rays 0.34 seconds apart. Phase II widens each dial from 74 to 93 and raises the refund ceiling to 5.5%. Ride the gold side around the rays and cut in before spending a burst.

**Rare · Minute Feather · 6 s.** A pinion with a small dial. Gain 35% haste and intercept one nearby hostile shot every 0.23 seconds within 174. A cyan return line hits a nearby foe if available. Glassy 812 Hz activation.

**Art and sound.** A white heron in lapis robes carries an hourglass against a brass clock collar. Twelve hour points wind backward into the collapsing dial. Two separated glass ticks signal the cast. Budget one shard, one tether and two local fields per cast, no global time scaling or stacked rates.

### 217 · Kharvessa — Empress of the Toll

`kharvessa` · Cinderfang Peaks · Red · tier 5 · Deep, Depth 10+ target · weight 1, slots 3 and 4 at 1/9 and 1/8.

**Inspiration and passive.** A hoard monarch tempts runners to cross her line of fire. Each coin pays once on contact. The star pays 15 base gold. A crossed counterfeit pays 3 and still explodes at its marked site.

**Fight.** The Red Tithe stamps a diagonal brand and an offset impact. Toll Gold scatters three coins with 1.95 seconds to collect and leave. Kiln Arc outlines a 320-unit sector for 1.24 seconds, then sweeps one live flame edge across it in 1.14 seconds. Slip behind the edge or retreat beyond its tip. Phase II opens with a wider 2.55-radian sweep and a pair of coins. The separate three-coin warning shortens to 1.55 seconds. The star is safe from the coin blast alone.

**Rare · Tollfire Ruby · 8 s.** A faceted scale with a gold seam. Pulse every 0.6 seconds. The outer 42 of a 152-radius ring deals four times the inner damage and pays 3 base gold once per successful rim pulse. Amber double rim and a 126 Hz strike.

**Art and sound.** A scarlet highland dragon pinches a coin above a ruby gorget. Nine coins bounce away as her wings fold. Low sawtooth breath and short, bright pickup pings. At most three coins or a sweep plus two coins. The sweep can strike once.

### 218 · Thesmara — Mother of the Orchard

`thesmara` · Elderwood Forest · Green · tier 4 · Mid, Depth 4+ target · weight 1, slots 1–3 at 1/3, 2/9 and 1/8.

**Inspiration and passive.** A hive matriarch shares traits through a circle of radius 230. A moth supplies 35% speed, a spider supplies 32% damage reduction and a mantis restores 5.5% maximum HP per second to linked brood. Each trait applies once. Pulling the last donor of a type away or killing it removes its gift immediately.

**Fight.** Sickle Bloom draws converging thorn lanes. Hatch Comb shows two hexagons for 1.22 seconds and rotates the donor pair. Pollen Fork fires two rays unaided or three while linked. Armor widens them from 28 to 42 and speed shortens the wind-up from 1.32 to 0.98 seconds. Phase II hatches all three types together. Kite the frontline out of the links, then remove the green healer or amber guard before focusing the queen.

**Rare · Orchard Diadem · 9 s.** A budding three-point crown. Gain 28% speed, a 24% reduction modifier and a 2.5% maximum HP healing request each second under the normal drain cap. Lime ripples and a 366 Hz hum.

**Art and sound.** Bright leaf wings, honeycomb abdomen, fern antennae and paired ivory sickles. Nine empty cells peel away on defeat. Two close frequencies beat like wings. Six live brood globally, three trait bits, one link per donor.

## Batch 2 · Live

Copies, plates, banners, buff recipients, sky knots, stones and sentinels share their respective caps across overlapping encounters. A saturated encounter skips extra spawns. Defeating a boss retires its fixtures and releases their slots.

### 219 · Velisca — Blade of the Second Shore

`velisca` · Sapphire Shoals · Blue · tier 4 · Mid, Depth 4+ target · weight 1, slots 1–3 at 1/4, 2/9 and 1/8.

**Inspiration and passive.** A phasing mirror duelist trades places with her reflections. Only the living twin leaves ripples and a persistent shadow. The first hit on a false body opens a shard fan. Piercing shots cannot trigger a second fan during that volley.

**Fight.** Split Step draws two silver footprints for 1.2 seconds before she changes sides. Glass Riposte shows three narrow shard paths for 0.95 seconds following a mistake. At half life, Crossed Wake paints two crossing dash lanes for 1.4 seconds and swaps the shadow once before locking. Move so the real twin is nearest to automatic attacks. Deal 2.3% of maximum HP to break her silver guard, stun the reflections and clear unfired fans.

**Rare · Shoreglass Foil · 7 s.** A divided rapier. Every second, mirror the last direct hit at 70% against a different nearby enemy. One cyan afterimage lunges with a metallic double click.

**Art and sound.** A pearl lamellar fencer with a split blue sash and a moon-shaped blade. Her reflection kneels first, then fractures upward through her. One soft footfall versus two glass taps. Cap two copies, three warning lanes and six live splinters. Copies share one animation clock.

### 220 · Bronnekar — Pilgrim of the Nine Locks

`bronnekar` · Sunlit Plains · White · tier 5 · Outer, Depth 7+ target · weight 1, slots 2–4 at 2/11, 1/7 and 1/7.

**Inspiration and passive.** A walking treasury carries its own repair procession. Three numbered shield tablets orbit an exposed bronze heart. Each correct break moves the lit notch to the next tablet. Hitting out of order deflects one shot and briefly darkens that plate.

**Fight.** Lockwheel projects a ray for 1.1 seconds before swinging it through a quarter turn. Mending Procession lights three paths inward for 2.4 seconds, then restores 2% HP per surviving tablet. In Phase II, Countermarch flashes reversing arrows for 1.3 seconds before the wheel changes direction. Circle with the lit plate so it catches fire first. Each plate takes 1.3% of maximum boss HP to break. Completing the sequence cancels repair, exposes the core and keeps the wheel jammed for six seconds.

**Rare · Ninth Keywheel · 8 s.** A key stem inside a cog. Three orbiting teeth each break one hostile shot, then fly into the nearest foe. A gold tooth fades on each brass clack. No refill during the use.

**Art and sound.** A sun-bronze shrine on massive sandstone feet, little shutter doors and high curved handles. Doors fly open and an empty shell settles in layers. Hollow locks tick in ascending order. Cap three plates, one sequence cursor and one wheel.

### 221 · Neruvain — Chancellor of the Broken Sky

`neruvain` · Wanders all planes · Blue and Red · tier 5 · Outer, Depth 7+ target · slots 3–4 · weight 0.5.

| Plane | Slot 3 | Slot 4 |
|---|---|---|
| Sunlit Plains | 1/14 | 1/14 |
| Sapphire Shoals | 1/16 | 1/12 |
| Dreadmire Swamp | 1/16 | 1/14 |
| Cinderfang Peaks | 1/18 | 1/16 |
| Elderwood Forest | 1/16 | 1/14 |

**Inspiration and passive.** A storm archmage composes a destructive chain from careless kills. Each kill within 85 of the player charges a visible knot, up to three. Travel 100 without another close kill to discharge one.

**Fight.** Quiet Thunder stakes the runner's last position for 1.1 seconds. With a knot, Frost Script follows the last movement vector with a 1.2-second icy seam. A second knot adds a fire circle at its far end after 1.4 seconds. Phase II spends the third knot to reverse the order, showing the next element on the staff. Curve away from the old track and kill at range. An empty staff fizzles after the first strike.

**Rare · Squallweft Cuff · 6 s.** A braided cuff with three stones. Every third direct hit rotates through a bolt with up to two bounces, a slowing impact and a fire splash, with a 0.4-second gate. A blue-white-orange thread follows the target with a snap, chink or hiss.

**Art and sound.** Windblown scholar, three-pronged copper rod and layered blue and vermilion cloak. The knots unravel from top to bottom on defeat. Cap three charges, three pending marks, one stored direction and one cue per link.

### 222 · Dorrunel — The Cairn That Walks

`dorrunel` · Elderwood Forest · Green · tier 5 · Deep, Depth 10+ target · weight 1, slots 3–4 at 1/8 and 1/7.

**Inspiration and passive.** A living mountain lends motion to the surrounding earth. A cracked boulder remembers the last direction it was pushed. Rolling one into a wall breaks that wall and interrupts the next awakening.

**Fight.** Ridge Rise draws two short broken contours for 1.6 seconds before lifting cover, reserving a traversable opening. Root of Stone shows a 1.3-second rumble under one contour and walks it toward the runner as a sentinel. Phase II adds Scree Run, a downhill boulder lane with 1.2 seconds of falling grit. Dodge behind the stone, push it through the contour and follow the breach. Push the roller by walking into it or shooting it.

**Escape paths.** Each three-tile wall requires a walkable ring all the way around it, including corners. This gives any path through the footprint a detour around the wall. Check the ring and player clearance at preview and impact, then remove a wall if its ring closes. The pushable boulder never blocks a walking tile.

**Rare · Cairnrunner Heel · 8 s.** A stone boot sprouting grass. After each 110 traveled, leave a slab for 1.5 seconds that slows enemies and absorbs one hostile shot. Two slabs maximum. Green fissures and a low stone knock mark each footfall.

**Art and sound.** A long-backed granite beast with a single oak growing across its shoulders. Knees become scree and the oak stays upright for one beat. Cap four temporary wall pieces, two sentinels and one roller. Use local collision shapes with a six-second lifetime. No permanent terrain writes.

### 223 · Maerelle — Marshal of the Goldwind

`maerelle` · Sunlit Plains · White · tier 4 · Frontier, Depth 1+ target · weight 1, slots 1–2 at 1/3 and 2/11.

**Inspiration and passive.** A mounted aura champion turns a pair of standards into a moving front. Within 132 of the sun standard an ordinary foe wards one hit. The pennant grants 25% haste. A spent ward refreshes on re-entry after a three-second cooldown. Each standard has 2.2% of maximum boss HP.

**Fight.** Raise Colors plants a breakable banner after 1.3 seconds of cloth shadow. Processional Lance marks a 1.25-second charge between the marshal and a standard. At half life, Joining Day shows a bright connecting band for 1.6 seconds before the flags exchange powers. Approach from outside the circles to put a pole first in the firing line. Breaking one during the charge leaves the rider dismounted and exposed.

**Rare · Vane of the Dawnroad · 9 s.** A sunlit forked pennant. Drop one traveling standard at activation and relocate it after each 160 traveled. Inside 110 gain 30% attack speed and the first entry blocks a hit. A gold weave follows the runner with a cloth snap.

**Art and sound.** A tall cavalry captain on a wheat-colored courser, square shield and a long streaming pennant. Horse and rider bow as both standards wrap the lance. Two distinct horn calls identify the gifts. Cap two flags, one connecting band and eight buff recipients.

## Batch 3 · Live

Echoes share each limit below. Active pools keep their warning slots. A new arrival can cancel a pending attack, and a saturated cast skips optional bodies or marks. Defeat and endless retirement clear the owner's hazards and troops.

### 224 · Ulbriss — Brewer of the Ninth Mire

`ulbriss` · Dreadmire Swamp · Black · tier 4 · Mid, Depth 4+ target · weight 1, slots 2–3 at 2/7 and 1/8.

**Inspiration and passive.** A plague brewer cultures pairs of living brews. A large ooze splits once. Both halves trail a dotted path toward their sibling and fuse after touching for 0.75 seconds, recovering a quarter of the original mass.

**Fight.** Tilted Vat outlines a pool and drift arrow for 1.2 seconds. Bitter Distillate marks the split points for one second. Phase II adds Backwash, reversing the pools after a 1.4-second bubbling warning and drawing both halves inward. Pull one half outside the current and finish it. An unmatched half dries into a safe patch, opening a route through the next pour.

**Brewing.** Copper Spill opens with a toxic splash and a crossing lane. Each vat drifts at 27 units per second for 12 seconds. Step within 80 of a half to draw it away. Each starts with 37.5% of the parent's remaining health. Losing contact resets fusion progress. A survivor leaves a 54-radius refuge for 12 seconds, with at most two refuges. Each culture lasts at most 14 seconds.

**Rare · Cork of Last Spring · 7 s.** A stopper with an emerald drop. Each second purge poison and convert one nearby hostile toxin into a harmless healing puff worth 2% maximum HP. Green bubbles break to a cork pop even when only the purge fires.

**Art and sound.** A hunched apothecary under a huge copper coil, with a sloshing glass backpack and reed stirring pole. On defeat the vat drains through the boots. Cap two pools, two sibling pairs, one split per parent and one bubbling voice per active pair.

### 225 · Kezrath — Reaper of Unpaid Names

`kezrath` · Dreadmire Swamp · Black · tier 5 · Deep, Depth 10+ target · weight 1, slots 3–4 at 1/8 and 1/7.

**Inspiration and passive.** A soul collector feeds a weapon instead of rebuilding bodies. A credited death leaves a soul bead moving toward the scythe for two seconds. Passing through a chain severs it and denies one charge.

**Fight.** Roll Call traces the chains for 1.2 seconds before collection. Final Account outlines a cleave for 1.6 seconds, gaining 18 degrees per delivered bead up to 180 degrees. In Phase II, Counterweight announces a returning narrow cut with a second flash 0.95 seconds ahead. Intercept the shortest chains, dodge through the back gap and punish the empty weapon. Charges clear after each cleave.

**Claims.** Debt of Dust crosses two pulling lanes. On an ordinary credited death, Orsaveth has first claim within 420. Otherwise the nearest live Kezrath can take one bead if space remains. Only unclaimed bodies can enter native return or guard queues. Death explosions still fire. Props, summons, hunters, returnees and raised troops cannot feed the chains. A cleave locks its angle at the start of the warning, from 108° empty to 180° full. The return covers 45°.

**Rare · Ferryman's Notch · 6 s.** A hooked tally blade. Up to four kills store notches. Every 0.8 seconds spend one to cut an arc toward the nearest foe and heal 1% maximum HP on a hit. Lilac links break with a chain scrape.

**Art and sound.** A horned bronze-masked demon with a long black sickle and pale tally cords. The blade falls point first and four severed cords rise. The pitch of the chain rattle climbs with the count. Cap four in-flight beads or stored charges combined and one sweep plus one return.

### 226 · Rillovar — King Below the Whitecaps

`rillovar` · Sapphire Shoals · Blue · tier 5 · Deep, Depth 10+ target · weight 1, slots 3–4 at 1/8 and 1/6.

**Inspiration and passive.** A tide serpent bends motion toward a shifting eye. A runner steering tangentially accumulates enough drift to cross a wave gap. The eye itself stays calm.

**Fight.** Sounding draws spirals for 1.4 seconds before a three-second pull. Breaker Gate shows a 72-unit opening in a curling wall 1.5 seconds before passage. In Phase II, Below the Keel leaves a traveling foam seam for 1.3 seconds and the serpent breaches beyond the old eye, reversing the current. Follow the curl, enter the eye while the wall passes and leave through the bubble gap before the breach.

**Current.** Crown of Brine stamps a flooded lane and impact. The eye has radius 48 and travels up to 32 along the wave's path. Current displacement stays below 92 units per second, ends at radius 248 and leaves no residual velocity. If terrain blocks the direct route to a gap, it opens on the runner.

**Rare · Whitecap Keel · 8 s.** A carved fin on an ivory prow. Move without current displacement and leave a wake that pushes nearby ordinary enemies aside every 0.4 seconds. A white V spreads behind the runner with a rolling surf wash.

**Art and sound.** A coiled sapphire sea king with a white sail crest, long whiskers and a coral torque. Tail vanishes first, then the crest sinks into the closing eye. A descending bass swell precedes the breach. Cap one pull, two wall segments and one breach marker, with the pull released before breach damage.

### 227 · Yseldra — Magistrate of Four Winds

`yseldra` · Sunlit Plains · White · tier 5 · Outer, Depth 7+ target · weight 1, slots 2–4 at 2/11, 1/7 and 1/7.

**Inspiration and passive.** A winged arbiter remembers the last two steering quadrants. Repeating a heading twice or standing still for 1.2 seconds fills the corresponding rune. An honest turn of at least a quarter circle clears one pip.

**Fight.** First Writ outlines the repeated quadrant for 1.4 seconds before striking only that wedge. Narrow Appeal contracts the safe central disk over 1.8 seconds while the old heading stays marked. Phase II adds Second Witness, a second wedge with its own one-second warning. Turn through an unlit quadrant, cross center and change heading before returning. Ignore involuntary knockback when counting directions.

**Steering.** Brass Verdict draws two crossing lanes. The judge samples movement every 0.6 seconds. Turn before the warning to clear a pip and earn a harmless writ. After the warning starts the direction is fixed. Narrow Appeal contracts from radius 114 to 30. Echoes share one steering history.

**Rare · Seal of Reprieve · 7 s.** A four-point compass stamp. A deliberate right-angle turn stores a block, with one stored at a time and a 1.6-second refill delay. Each block cracks a gold quadrant to a clear gavel tap.

**Art and sound.** A stern winged judge with two pairs of white feathers, squared brass scales and a broad flat sword. Scales balance and four rune panels fall away. Four short pitches identify the quarters. Cap two heading samples, four cosmetic runes, two wedges and one safe disk.

## Batch 4 · Live

Thorn Waltz, Ember Spoor, Anvil Stroke and Starless Meridian open the four encounters. A hunter stalks for at most three seconds before committing. Overlapping bosses share the caps for each family, including the scent and weakness histories. Breaking a marked flanker, decoy or battery removes its pending attack. The belt and well each reserve one warning slot.

### 228 · Pellithorn — Host of the Crooked Feast

`pellithorn` · Wanders all planes · Green and Blue · tier 5 · Outer, Depth 7+ · slots 2–4 · weight 0.5. Slot 2 gives 1/11 on the Plains, 1/7 in the Swamp and 1/9 elsewhere. Slots 3 and 4 share Neruvain’s odds.

**Inspiration and passive.** An archfey changes places with a flowering decoy. A mirrored veil turns the first three ordinary projectiles it intercepts into harmless petals, each falling at the real body's next destination. Beams, area damage and ultimates bypass the veil.

**Fight.** Courtesy Bow marks two safe landing pads for 1.2 seconds before the host and decoy exchange positions. Briar Banquet telegraphs a flank crescent from the petal pile for 1.1 seconds. In Phase II, Last Invitation paints the return pad 1.4 seconds before a second swap, then drops the veil. Move toward the petals to redirect automatic fire and step behind the crescent. A broken decoy cancels the return trip.

**Rare · Guestleaf Mask · 8 s.** A split oak-leaf mask. Every 1.5 seconds leave a two-second decoy at the runner's last turn. It draws the next ordinary aimed volley and bursts into teal petals with a wooden chuckle. One decoy at a time.

**Art and sound.** Foxlike woodland host in a kingfisher coat carrying a fan of plate-sized leaves. The coat opens into a flock of folded leaves as the mask drops. A dry woodblock answers a reed whistle. Cap two pads, one copy, three petals and a single crescent.

### 229 · Vorskai — Hunter Beyond the Embers

`vorskai` · Cinderfang Peaks · Red · tier 4 · Frontier, Depth 1+ · slots 1–3 at 1/3, 2/9 and 1/9 · weight 1.

**Inspiration and passive.** An apex hunter circles beyond ordinary attack range. Ember tracks mark the player after 1.5 seconds of straight travel. An abrupt turn breaks the scent. The leader must enter range after three seconds of stalking even if the runner never takes the bait.

**Fight.** Scent Cut shows two hounds' projected intercepts as 1.3-second dotted lanes. Low Pounce marks the side opposite the runner's last turn for 1.2 seconds. In Phase II, Ring the Quarry lights a third approach after a 1.5-second howl. Cut across the nearest lane before it closes. A missed intercept leaves that hound stunned and opens the corresponding side of the ring. Killing a flanker denies its lane.

**Rare · Cindertrail Spur · 6 s.** A three-toed red spur. Turning sharply after 70 traveled stamps one burning footprint, granting 40% speed for one second and damaging pursuers on the old route. Two prints persist, each for 1.5 seconds. Red tracks answer a short hunting bark.

**Art and sound.** Low six-legged copper hound with a broad smoke-striped mane, ember nose and high hooked tail. Three track pairs extinguish backward into a curled tail. Use directional paw thuds and a low howl. Three flankers, three lanes and one scent history sample.

### 230 · Braskenne — Smith of Unfinished Wars

`braskenne` · Cinderfang Peaks · Red · tier 5 · Outer, Depth 7+ · slots 3–4 at 1/9 and 1/8 · weight 1.

**Inspiration and passive.** A forge master sheds one scrap plate on a damaging hit, limited to one per 0.65 seconds. A worker can collect three plates to improve an emplacement. Running over a plate quenches it.

**Fight.** Hammer Call outlines the next worker route for 1.2 seconds. Rivet Battery sights a 1.3-second single shot down a fixed rail. At half life, Walking Foundry shows a silhouette for two seconds before converting a loaded turret into a striding automaton with a forked volley. Deal 3% maximum boss HP to the smith during assembly to spoil the weld. Sweep up nearby plates and save burst damage for the final hammer stroke.

**Rare · Last Rivet · 10 s.** A black nail with a white-hot head. Every fourth damaging hit stores a plate, at most one per 0.4 seconds. Three plates discharge a piercing red bolt toward the nearest target. One live bolt, sparks and a sharp hammer strike.

**Art and sound.** A broad dwarf wearing a portable furnace, a massive square hammer and a copper mechanical gauntlet. Hammer drops, then a shower of cold rivets buries the gauntlet. Cap six plates with eight-second lifetimes, one worker and two machines. One clank per plate interval.

### 231 · Othruun — Hunger Between Suns

`othruun` · Wanders all planes · Colorless · tier 5 · Deep, Depth 10+ · slot 5 and endless finales · weight 0.5.

**Inspiration and passive.** A planar colossus changes its weak element every six seconds. The central aperture shows the current color and the next glyph. Matching damage gains 40%. Crossing the opening in the orbit attunes the runner's next three attacks so every build can exploit it. Other attacks always deal normal damage.

**Fight.** Hollow Orbit draws six asteroid silhouettes and a wide missing sector for 1.6 seconds. Treat the moving belt as one annular hit check with an angular opening and a shared hit cooldown. Falling North marks one gravity well for 1.4 seconds before a two-second pull. At half life, Eclipse Turn signals an orbit reversal with three ticks over 1.5 seconds and advances the weak element. Follow the break, sling past the well and fire the stored attacks through the core.

**Rare · Kernel of Noonless Sky · 8 s.** A hollow black sun with a white center. Three little moons orbit the player, drawing loose rewards inward. Each absorbs one projectile and launches toward a different foe. Ivory trails and three descending glass knocks mark the spent moons.

**Art and sound.** A walking arch of floating dark stone around a bright circular absence. Arms collapse into the missing sector, leaving a single shrinking pearl. Low filtered pressure gives way to silence on defeat. Six visual rocks on one analytic belt, one well, one weakness cursor and three attunement charges.

## Reproduction and review

The seventeen accepted poses were made with the built-in image generator on transparent backgrounds. Each base slug and `boss-<dex>-<lowercase-hyphenated-title>` pair stores the same original PNG and exact request so both established processor modes can run independently. The small portraits use individual face crops. The 96 px portraits sample the complete source. Large variants double the first base Idle bounds and keep a 48,90 foot anchor. The normal 3× and dense 1.5× animators agree on the same collision geometry.

1. Run `python -B tools/process-sprite.py --dex 215` followed by `python -B tools/process-sprite.py --bosses --dex 215 --preview`. Repeat for 216–231. The recipes are in `content/creatures.json` and `art-raw/boss-recipes.json`.
2. Run `npm run build:data` to refresh generated modules, the SHA-256 inventory and offline files. Run `npm test` for the complete suite or use `npm run test:boss-batch1`, `npm run test:boss-batch2`, `npm run test:boss-batch3` or `npm run test:boss-batch4` for focused coverage.
3. Run `node tools/capture-m4-2-boss-batch1.mjs <output-directory>`, `node tools/capture-m4-2-boss-batch2.mjs <output-directory>`, `node tools/capture-m4-2-boss-batch3.mjs <output-directory>` or `node tools/capture-m4-2-boss-batch4.mjs <output-directory>` for the fixed-step encounters, chip and portrait sheet. The shared launcher always passes `--headless=new --mute-audio`. The captures use staged positions, production casts and seeded terrain.
4. Run `npm run sim:boss-sanity` for 150 seeded fights. All 30 bosses face the same five champion builds at Depths 1, 4, 7, 10 and 12. This sandbox comparison uses slots 1 through 5 regardless of regional eligibility. The runner starts one XP short of a level, so every victory tests the item, collapse, chest and level picker in order. Ordinary losses count in the results. No fight may exceed 120 seconds.
5. For hands-on testing, start a sandbox run and choose **Test a boss** in the Dev Mode panel. Return to the normal run screen to use E or the item chip after taking the chest. The picker stays unavailable during another arrival, live encounter or collapse.
