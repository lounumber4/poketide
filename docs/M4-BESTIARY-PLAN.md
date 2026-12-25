# ManaTide 4.0 · Living Planes

## Release map

Reserve 115–214 for 100 enemy-only encounters. Each plane owns 15 regulars and five hunting mini-bosses. Wave 1 introduced five pilots. Waves 2–6 complete all five planes. All 100 rows marked **Live** are in play. Never compact the gaps. Numeric IDs 1–114, their secondary affinities, and saved collections stay intact.

|Wave|Owner|Range|Deliverable|
|---|---|---|---|
|0|Shared systems|115–214|Reserve the roster, lock homes, separate depth selection from stat clocks, add hunter and ability systems|
|1|Five pilots|115, 135, 155, 175, 195|Hunting, cues, real signature casts, loot, 96 px art, tests and review frames|
|2|Sunlit Plains · plains|115–134|Finish 116–134 and refine 21 existing regulars|
|3|Sapphire Shoals · tides|135–154|Finish 136–154 and refine 21 existing regulars|
|4|Dreadmire Swamp · bog|155–174|Finish 156–174 and refine 21 existing regulars|
|5|Cinderfang Peaks · peaks|175–194|Finish 176–194 and refine 20 existing regulars|
|6|Elderwood Forest · wilds|195–214|Finish 196–214 and refine 18 existing regulars|
|7|Full cast|All|Cross-plane balance runs, retry and save tests, offline audit, final desktop and phone review|

Each plane owns its own encounter recipes, counterplay tests, silhouettes, atmosphere and escalating hazards. Rebuild shared generated files after merging. Leave the 13 scripted bosses separate. The 101 base regulars are all rows without the boss flag, including IDs above 101.

## Depth, pressure and counterplay

|Ring|Levels|Base species tiers|Visual scale|Mechanical progression|
|---|---|---|---|---|
|Frontier|1–3|0, 1|0.90×|One readable action per family. Introduce the first hunter at Lv. 3.|
|Mid|4–6|2, 3|1.00×|Pair a movement check with a support or area threat. Give each pair a shared escape route.|
|Outer|7–9|4|1.15×|Add a third beat such as a lingering trail behind a rush. Stagger warnings from two hunters.|
|Deep Wilderness|10+|5|1.22×|Combine a formation, terrain control and a finisher. Leave an exit through each pattern even with three hunters.|

Regulars use the first plane in the stored array. At each spawn, including formations, sample the next pool with probability rising linearly from zero to one over 3.5–4, 6.5–7 and 9.5–10. Use the actual whole depth for size. Contact scales from the old 0.85 up to 1.02. Time selects the underlying stat curve. The six stat tiers still interpolate and endless scaling still applies. Scripted local summons can call specific species, including the wight's skeletons. Replace visiting bosses' out-of-plane calls with a local draw. Ordinary summoned swarms keep their small bodies.

Each pilot previews Mid at Lv. 3, when the player has had two levels of terrain practice. Eligibility starts at 40 seconds **and** Lv. 3. Each remains eligible deeper. Add the next hunter at 5, two at 7 and 9, then a finale at 10. Spawn just beyond the viewport. A double chevron points toward the arrival, then a short name and health strip travel with the body. Cap live pursuits at 1 / 2 / 3 through Lv. 6, at 7–9 and at 10+ respectively. Wait 44 / 34 / 27 seconds between arrivals. Retreat sheds excess pursuers without credit. One can follow back to the starting area. Stop new arrivals ten seconds before the scheduled warning, throughout the landing, echoes and fight, and for six seconds afterward. Use the actual encounter clock including the 90-second endless cadence. Clear hunter hazards during landing.

**Lv. 10 is inclusive for hunters.** Use player depth when the hunt starts for the hunter's tier, size and 50% Protection eligibility. The concurrent cap follows current depth. `G.Realm.threshold` remains 10. The older strict comparison still starts Reign, its records and sealed puzzle chests at 11. Ordinary chests already roll Protection at any level. Hunter kills use one independent coin flip and the existing ward inventory, with no second chest roll. Full ward stock stays full. The older loot-zone names on the depth badge describe chest economics and have separate boundaries.

A credited kill bursts into ten normal XP shards, pays four times the same-position elite Orb rate, and leaves a medium or large heart. Apply a +1 tier relic roll with an uncommon floor immediately. An exhausted eligible inventory converts it to another Orb payout. XP uses the ordinary boss bank. Hunters have no boss chest, evolution credit or modal reward. They keep the original equal-start rules.

## Ability contract

A foe carries `enemyOnly: true`, one home plane, a tint, and an ordered `mechanics` array. Use `ring` 0–3 for regulars and `miniBoss` with `minDepth` for hunters. A recipe gives `kind`, `reach`, `wind` (seconds), `recover` and shape dimensions in world units. `power` multiplies the attacker's damage. `plan` locks geometry, `covers` tests it, `update` advances the cast, `fields` ticks surviving zones, and `ground` and `draw` split ground art from critical outlines. Gameplay uses simulation time. Reduced motion keeps warning geometry. No new behavior is assigned to legacy families.

|Status|Primitives and parameters|What to do|
|---|---|---|
|Live|charge with length, r, speed, optional pounce and trail|Leave the fixed lane sideways. A swept hit can land once. Wait out fissures before crossing back.|
|Live|rally with r, limit, speed, damage and life|Golden links and crowns mark up to six allies for four seconds. Speed rises by up to 28% within the 365 cap and damage by 25%. Separate the pack or kill the leader. Repeated buffs refresh.|
|Live|pull with r, force and life, then cone with r and arc in radians|Steer out of the whirlpool, then turn behind the turtle. Pull forces do not stack.|
|Live|summon with adds, r and limit, slow with r and life|Clear the two or three raised guards before the next call. Leave the hand circle to recover movement.|
|Live|shockwave with radius r and width, snare with length, r and root|Step inward or outward from the annulus. Dodge across the thorn line. The brief root shares existing snag immunity and landing escape.|
|Live|push, chill, salt, trench and leap|Step outside the sector or landing ring. Armor loss leaves 35% of current armor for 3.3–3.7 seconds. Repeated hits refresh the timer.|
|Live|brine, bounce, mirrors and bell|Diamonds mark banks. Cross the dashed path before the orb arrives. The glass orb strips armor only on its return.|
|Live|surface, breaker, eddies, surge and wall|Move off the breach mark. Submerged foes cannot be hit. Cross a surge sideways or escape around the ends of a moving wall.|
|Live|fuse, blast, mire, venom, hop, hex, web and lanterns|Dodge the death ring, leave the poison or step off the marked circle before the delayed attack. Lantern pips indicate burst order.|
|Live|drain, thread, graves, shore and route|Break range, cut the moving link by killing a partner or destroy the grave or sentry before detonation. Leave the slow lane and cross the skiff wake.|
|Live|reanimate, cairn, horn, drag and consume|Finish a walker or knight with at least 25% of maximum HP in excess damage. Break a mound, interrupt the horn with a single 22% hit, escape the dragged fuse or kill the marked walker before it heals its owner.|
|Live|guard, link, plant|Blue arcs block half of frontal hits. Flank the arc or hit the formation with an area attack. Separate a gold speed link or blue renewal link, kill the source, or break a planted banner. Watch for a reflected burst.|
|Live|flare, sectors, dive, thrust, landing and patterned charges|Escape the locked warning. A flash shades only distant terrain outside an open arc. Green marks the safe sector. Destroy the tethered outrider to remove its lane.|
|Live|prints, ignite, powder, plates, fracture, shatter, glass and parry|Leave footprints and delayed cracks, kill a runner before the fuse runs out, chip armor with impacts, and aim around the blue reflecting arc.|
|Live|pumice, blocks, slab, mortar, fanfall, plunge, kiln and shed|Dodge fixed landing circles. Leave the split between blocks, the dive path and burning craters. Break the carriers before they erupt.|
|Live|roll, fork and cross|Step off the curved line before detonation, skirt the retreat forks or leave the intersection before the vent opens.|
|Live|flank, crisscross, herd, moonrun and burrow|Mint dashes show the approach. Leave the final strike lane, steer away from the seed or step off the emergence circle.|
|Live|seed, petals, weave, oak-ring, divide and fan|Leave each bud before its timer fills. Cross the vine after either end opens. Spore fans shorten nearby fuses but leave at least 720 ms on any seed they hasten.|
|Live|spores, pipes, hive and spore-slam|Walk out of the drifting motes. Watch the pack's dotted paths and step inside the giant's ring before it roots.|
|Live|rootline, briar-fork, root-ring, heartbark, rose and grove-slam|Cross a lifting root before it closes. Dashed amber thorns precede a solid reflecting guard. Attack behind the rose shield or punish the Ancient's exposed slams.|

## Sunlit Plains · 115–134

Bronze dusk lengthens the shadows in Mid. Outer dust squalls sweep across cavalry tracks. During the Deep eclipse, sunstone cracks light in sequence before splitting the ground. Keep crack edges visible through dust. Refine gold against wheat with cool shadow bands and separate the mounts' feet. Teach frontal shields, then solar links, blinding flares and crossing charges.

|Dex|Name|Ring|Class|Silhouette|Mechanic|
|---|---|---|---|---|---|
|115|Pride-King of the Golden Steppe|Mid preview 3|Mini **Live**|Sunray mane and gold shoulders|Pounce lane, then rally nearby allies|
|116|Bronze Gate Guard|Frontier|Regular **Live**|Braided tower shield|Half damage from the front until flanked or struck by an area attack|
|117|Sunbell Herald|Frontier|Regular **Live**|Tall bell on a pole|Link one ally for a speed boost|
|118|Dawn Courser|Frontier|Regular **Live**|Low neck and streaming crest|One straight gallop with a long recovery|
|119|Halo Hawk|Frontier|Regular **Live**|Crescent wings|Flare briefly dims distant terrain outside the safe arc|
|120|Gilt Spearman|Mid|Regular **Live**|Long leaf spear|Brace behind a guard, thrust down its side|
|121|Beacon Matron|Mid|Regular **Live**|Three mirror fans|Link two guards and renew their shields|
|122|Amber Charioteer|Mid|Regular **Live**|Twin wheels and reins|Charge toward a beacon, leaving a safe inside turn|
|123|Daystar Marshal|Mid 5|Mini **Live**|Horse with a split banner|Rally a shield wedge, then signal two parallel lanes|
|124|Steppe Falconer|Mid|Regular **Live**|Raised leather glove|Mark a flare circle before a bird dives|
|125|Ivory Phalanx|Outer|Regular **Live**|Overlapping kite shields|Share frontal reduction until a flank breaks the line|
|126|Sun Lance Rider|Outer|Regular **Live**|Tall lance pennant|Charge past a guard and turn for a second lane|
|127|Daybreak Oracle|Outer 7|Mini **Live**|Ring of brass mirrors|Flash three sectors, then charge through the lit pair|
|128|Mirror Acolyte|Outer|Regular **Live**|Tilted bronze disc|Redirect a solar link into a flare when it breaks|
|129|Lionheart Standard|Outer|Regular **Live**|Broad cloth and spear butt|Plant a stationary rally point that can be destroyed|
|130|Highwind Hippogriff|Outer 9|Mini **Live**|Eagle forequarters and broad sails|Lift guards, rake a lane, land in a flash|
|131|Eclipse Duelist|Deep|Regular **Live**|Paired curved swords|Lunge behind a flare and guard the return stroke|
|132|Sunstone Mason|Deep|Regular **Live**|Hammer and cut stone|Build a shield line over charging cracks|
|133|Aurora Cataphract|Deep|Regular **Live**|Enclosed barding|Tether two riders, then split their charge lanes|
|134|Sovereign of Noon|Deep 10|Mini **Live**|Sun disc above a golden throne|Cycle shield wall, blinding fan and a cavalry break through the center|

## Sapphire Shoals · 135–154

The champion and wading foes sink 25% in shallows and 50% in deep water or armed undertow. Swimmers settle 12% and 24% below the surface. Flying foes cast a shadow and stay aloft. The waterline moves through a quarter of the body in 125 ms. The attack clock samples the feet immediately, running at 82% in shallows, 64% in deep water and 100% on dry ground. Dry ground, Protection from Blue and boss landings restore full cadence even during a windup. Ultimate timers run at normal speed.

|Level|Light and water|Extra currents|
|---|---|---|
|1–3|Sunlit sandbars and the normal tide|None|
|4–6|Sea mist and 8 units of tide rise|One every 13 s|
|7–9|Squalls, lightning and 12 units of rise|Two every 9 s|
|10+|Indigo edges, luminous spray and 16 units of rise|Three every 6.5 s|

A volley marks the player's last position for 1.35 seconds, with 220 ms between adjacent lanes. Leave the marked strip or stand in the 54-unit gap. A cyan surge pushes for 1.45 seconds and hits once for 5.5% of maximum health, with a minimum of 6 before mitigation. Violet undertow pulls for 2.1 seconds and counts as deep water. Protection from Blue prevents both effects. Boss landings clear currents, brine, hostile pools and armor loss. Reduced motion keeps the outlines and suppresses lightning.

|Dex|Name|Ring|Class|Silhouette|Mechanic|
|---|---|---|---|---|---|
|135|Riptide Tortoise|Mid preview 3|Mini **Live**|Reef plates and a cresting wave|Whirlpool pulls toward the eye before a wide snap|
|136|Pearl Skipper|Frontier|Regular **Live**|Splayed fins|Lob one brine orb that rebounds once|
|137|Undertow Eel|Frontier|Regular **Live**|Hooked tail|Draw the player toward a small eddy|
|138|Sandbar Crab|Frontier|Regular **Live**|One broad claw|Sweep a short push cone|
|139|Foamfin Hunter|Frontier|Regular **Live**|Triangular dorsal fin|Submerge, then surface at a marked point|
|140|Storm Conch|Mid|Regular **Live**|Spiral horn|Send a chilling wave across a current|
|141|Reef Pike|Mid|Regular **Live**|Needle jaw|Dive beneath an orb and erupt in its wake|
|142|Salt Witch|Mid|Regular **Live**|Salt crystal wand|Strip armor briefly with a pale wave|
|143|Breaker Walrus|Mid 5|Mini **Live**|Paired ivory tusks|Push toward a whirlpool, then breach its rim|
|144|Azure Nautilus|Mid|Regular **Live**|Tall ridged shell|Bank brine shots off marked shell fragments|
|145|Maelstrom Ray|Outer|Regular **Live**|Diamond wings|Cast opposing eddies before a central surge|
|146|Frostwake Diver|Outer|Regular **Live**|Trident and veil|Surface behind a slowing wave and thrust|
|147|Queen of the Coral Hall|Outer 7|Mini **Live**|Branching coral fan|Shed orb mirrors, pull inward, fire banked shots|
|148|Driftglass Nymph|Outer|Regular **Live**|Long glass ribbons|Strip armor along the return path of a bouncing orb|
|149|Deepwater Selkie|Outer|Regular **Live**|Seal mantle|Leap from a pool and push across its edge|
|150|Thunderjaw Whale|Outer 9|Mini **Live**|Split fluke and huge jaw|Dive, split the sea with a surge, then close a snapping cone|
|151|Lantern Angler|Deep|Regular **Live**|Glowing lure|Draw into the light and emerge on its far side|
|152|Abyssal Bell|Deep|Regular **Live**|Trailing jellyfish veil|Pulse chill and release rebounding brine inside the pulse|
|153|Sapphire Harpooner|Deep|Regular **Live**|Forked harpoon|Strip armor, then push the target toward a lit trench|
|154|Lord of the Drowned Strait|Deep 10|Mini **Live**|Coiled sea serpent and pearl crown|Chain submergence, paired whirlpools and a sweeping tidal wall|

## Dreadmire Swamp · 155–174

Mist thickens into will-o'-wisp fog, the fen floods with venom, and ghost lights trace a procession under a violet moon. Warn before grave vents open. Preserve the green eye and pale bone against mud. Separate the silhouettes of cloth, ribs and weapons. Mix corpse bursts, severable drains, poison, reanimation and slowing hexes.

Frontier has low mist and no vents. At Mid, Outer and Deep, mark one, two and three sites every 13, 9 and 6.5 seconds respectively. The first warning lasts 1.4 seconds. Neighbours open 260 ms apart. Mid vents close after 0.75 seconds. Outer poison lasts 2.3 seconds. Deep hexes slow for as long as the player stays in the 2.9-second eruption. Protection from Black prevents exposure. Landing clears fields, vents, remains and queued revivals.

Keep at most six returned bodies and ten returns plus hunter summons in play. Graves and sentries share eight slots. Store at most twelve corpse positions for seven seconds and keep at most 32 active fields. Returns pay no additional rewards.

|Dex|Name|Ring|Class|Silhouette|Mechanic|
|---|---|---|---|---|---|
|155|Barrow Wight Lord|Mid preview 3|Mini **Live**|Crown, mantle and green blade|Raise skeletons and pin routes with grasping hands|
|156|Bog Bladder|Frontier|Regular **Live**|Swollen reed sac|Pop after a short death fuse|
|157|Grave Wick|Frontier|Regular **Live**|Bent candle frame|Drain until the player breaks range|
|158|Marsh Adder|Frontier|Regular **Live**|Flat triangular head|Leave a small poison puddle|
|159|Ribcage Walker|Frontier|Regular **Live**|Exposed rib hoops|Reassemble once unless finished with excess damage|
|160|Fen Hexer|Mid|Regular **Live**|Knot staff|Slow a marked circle before a bite|
|161|Muck Leech|Mid|Regular **Live**|Long hooked mouth|Drain faster while standing in poison|
|162|Cairn Keeper|Mid|Regular **Live**|Stone pack|Rebuild a fallen guard unless its mound is broken|
|163|Ossuary Abbot|Mid 5|Mini **Live**|Bone crozier and heavy robe|Drain through two breakable graves and detonate the surviving link|
|164|Gravebell Toad|Mid|Regular **Live**|Bell throat|Hop into a slow zone and burst on death|
|165|Pallbearer|Outer|Regular **Live**|Long coffin frame|Drag a corpse into a hex then ignite its fuse|
|166|Fenlight Weaver|Outer|Regular **Live**|Skeletal hands and thread|Link to a minion and poison the ground beneath the link|
|167|Rotwater Colossus|Outer 7|Mini **Live**|Mound of peat and ribs|Drop mire pools, raise walkers and consume one to heal|
|168|Mourning Widow|Outer|Regular **Live**|Long spider legs|Weave a slowing web with a drain at its center|
|169|Bone Trumpeter|Outer|Regular **Live**|Curved brass horn|Hasten nearby reassembly until interrupted by burst damage|
|170|Ferryman of Ash|Outer 9|Mini **Live**|Skiff and long oar|Sweep the marsh, tether at shore and pop drifting corpses|
|171|Burial Knight|Deep|Regular **Live**|Broken lance and shroud|Return from a hex unless burst down, leaving poison on final death|
|172|Mire Lantern Swarm|Deep|Regular **Live**|Three linked flames|Spread slowing circles, then detonate them in order|
|173|Crypt Hound|Deep|Regular **Live**|Bony muzzle|Pounce on a drain target and trail venom|
|174|Monarch Under the Fen|Deep 10|Mini **Live**|Antique funeral mask and four arms|Hex a route, drain through bone sentries, then burst unbroken remains|

## Cinderfang Peaks · 175–194

Heat haze gives way to ashfall and a red caldera sky. Vents connect into fissures in Outer and erupt in alternating lanes in Deep. Retain cool silhouettes against lava, separate hammer heads from hands, and distinguish ember seams from hit flashes. Combine magma trails, fuse minions, fissures, chipped or reflecting armor and arcing boulders.

Frontier retains the regular meteor rain. At Mid, Outer and Deep start the first additional warning after four seconds and repeat every 13, 9 and 6.5 seconds respectively. Leave the vent before 1.4 seconds. At Outer two vents open 240 ms apart and their link erupts half a second after the first vent. Deep marks three parallel 44-unit lanes with 72-unit gaps. The center burns for 850 ms and cools for 210 ms before the flanks ignite. The hazard waits if there is no walkable exit. Protection from Red blocks damage. A landing clears both terrain and monster hazards.

At most six spawned carriers, eight returned shots and 36 Peaks fields (including up to eight prints) can coexist with the three terrain marks and 12 shared zones. An unaccompanied Powder Chief calls one runner. Carriers award no loot. Attack the Mountain's plates during windup to reduce the number of bombs.

|Dex|Name|Ring|Class|Silhouette|Mechanic|
|---|---|---|---|---|---|
|175|Basalt Minotaur Champion|Mid preview 3|Mini **Live**|Bull horns and forged hammer|Rush a locked line and burn along the actual traveled path|
|176|Coalfoot Hound|Frontier|Regular **Live**|Ember paws|Leave short-lived heat prints|
|177|Fuse Runner|Frontier|Regular **Live**|Barrel pack|Light a fuse on approach, disarm by killing early|
|178|Pumice Hurler|Frontier|Regular **Live**|Rock held overhead|Arc a stone to a fixed landing circle|
|179|Iron Crag Beetle|Frontier|Regular **Live**|Ridged metal back|Chip one plate per impact|
|180|Ember Golem|Mid|Regular **Live**|Block fists and furnace core|Open a delayed crack when its last plate breaks|
|181|Crater Ram|Mid|Regular **Live**|Spiral horns|Charge with a short magma trail|
|182|Powder Chief|Mid|Regular **Live**|Cask and torch|Light a nearby fuse runner and rally its speed|
|183|Anvil Ogre|Mid 5|Mini **Live**|Anvil maul|Lob hot blocks and split the ground between them|
|184|Glassback Drake|Mid|Regular **Live**|Black glass spines|Flash before reflecting frontal shots until chipped|
|185|Cinder Wheel|Outer|Regular **Live**|Spiked rolling hoop|Draw a curving trail and detonate at its end|
|186|Firepit Mason|Outer|Regular **Live**|Square stone shield|Lob armor plates that form delayed fissures|
|187|Kiln Mother|Outer 7|Mini **Live**|Towering walking kiln|Release fuse carriers behind a reflecting shell and vent along their tracks|
|188|Lava Skink|Outer|Regular **Live**|Blade tail|Split its retreat trail into two delayed forks|
|189|Cragbreaker Troll|Outer|Regular **Live**|Long stone arms|Shatter an armor plate into two arcing fragments|
|190|Scoria Roc|Outer 9|Mini **Live**|Hooked beak and ember wings|Drop a boulder fan, dive and ignite the impact sites|
|191|Slagbound Knight|Deep|Regular **Live**|Layered pauldrons|Reflect on a timed brace and step through a lava seam|
|192|Volcanic Salamander|Deep|Regular **Live**|Twin flame tails|Cross two trails and erupt their intersection|
|193|Blasting Foreman|Deep|Regular **Live**|Mortar on shoulder|Lob timed charges into existing fissures|
|194|Heart of the Mountain|Deep 10|Mini **Live**|Giant of stacked basalt plates|Shed armor as bomb minions, then connect their craters with cracks|

## Elderwood Forest · 195–214

Sun shafts turn amber, pollen winds drift across paths, and moonlit flowers mark the oldest grove. Roots lift before snaring. Keep safe paths visible beneath the canopy. Separate legs, bowstrings and antlers, with warm fur against cool green edges. Mix roots, pod mines, flanking packs, warned bark reflection and drifting slow clouds.

Frontier keeps the rotating gates under sun shafts. Mid adds amber light, pollen and a lifting root across the path. Outer deepens the canopy and adds a parallel bramble eruption. In Deep, blue-white flowers and a drifting slow cloud mark the oldest grove. The first extra warning starts four seconds into a ring. Repeat every 13, 9 or 6.5 seconds. Root, bramble and drift arm at 1.40, 1.71 and 2.02 seconds. Leave by the open side. Each pattern waits for 72 walkable units and reserves that exit against new growth. Protection from Green stops damage, roots, knockback and slows. Landing clears marks, fields, braces and pack calls.

At most 32 creature fields, 16 ripening pods, eight called flankers and three terrain marks coexist. Returning thorns deal 18% of a direct hit, capped at 9 before player modifiers, at most once per 650 ms per defender. The Ancient takes 35% extra damage during slam recovery.

|Dex|Name|Ring|Class|Silhouette|Mechanic|
|---|---|---|---|---|---|
|195|Elder Briar Bear|Mid preview 3|Mini **Live**|Broad bear, antlers and thorn plates|Rear for an annular slam, then root along a locked line|
|196|Hazel Lynx|Frontier|Regular **Live**|Tufted ears|Sprint to a flank before striking|
|197|Burr Sower|Frontier|Regular **Live**|Seed basket|Plant one pod that blooms after a delay|
|198|Sporecap Stag|Frontier|Regular **Live**|Shelf fungi on antlers|Shed a small slowing cloud|
|199|Willow Binder|Frontier|Regular **Live**|Whip branches|Raise one marked root line|
|200|Heartbark Stag|Mid|Regular **Live**|Bark cuirass|Warn with amber thorns before reflecting hits|
|201|Fern Prowler|Mid|Regular **Live**|Long green tail|Flank across a partner's path with a short speed burst|
|202|Orchid Mantis|Mid|Regular **Live**|Petal blades|Plant a pod then cut through its bloom|
|203|King of the Brambles|Mid 5|Mini **Live**|Crown of hooked vines|Root a forked lane and brace behind reflective bark|
|204|Thistle Satyr|Mid|Regular **Live**|Reed pipes|Call flankers toward a drifting slow cloud|
|205|Moss Giant|Outer|Regular **Live**|Mossy club and high shoulders|Slam a spore circle, then root its rim|
|206|Greenwood Pouncer|Outer|Regular **Live**|Heavy saber teeth|Accelerate around a pod and push prey toward it|
|207|Warden of the Hollow Oak|Outer 7|Mini **Live**|Hollow trunk and branch spear|Grow mines in a ring and reflect while they ripen|
|208|Vine Weaver|Outer|Regular **Live**|Leaf cloak and spindle|Connect two pods with a temporary snare|
|209|Honeycomb Druid|Outer|Regular **Live**|Hive staff|Split a cloud and send a pack around both sides|
|210|Moonhorn Elk|Outer 9|Mini **Live**|Pale crescent rack|Call flankers, cross the grove and throw a ring of roots|
|211|Wild Rose Knight|Deep|Regular **Live**|Rose shield and spear|Root on thrust, then reflect behind the shield|
|212|Thornback Badger|Deep|Regular **Live**|Striped head and low spines|Burrow past pods, burst out with a bark brace|
|213|Bloomwing Moth|Deep|Regular **Live**|Wide leaf wings|Fan spores over seeds and shorten their bloom timers|
|214|Ancient of the First Grove|Deep 10|Mini **Live**|Walking canopy and root arch|Divide the pack, bloom a corridor and alternate reflection with exposed slams|

## Review route

Run `npm run test:wave6` and `npm run sim:wave6` for Forest encounters, the completed roster and five seeded 20-second routes per champion at levels 2, 5, 8 and 12. Run `npm run capture:wave6` for two lineups, four staged depth views, phone and mechanic showcase. Set `MANATIDE_ARTIFACTS` to override the sibling logs directory. The trial counts completed casts, blooms, activated terrain marks and first exposures.

Run `npm run test:wave5` and `npm run sim:wave5` for the Peaks mechanics and five seeded 20-second routes per champion at each depth. Set `MANATIDE_ARTIFACTS` to the screenshot directory and run `npm run capture:wave5` for lineups, four depths, phone and overlapping mechanics.

Run `npm run test:wave4` and `npm run sim:wave4` to verify encounters and measure five 20-second routes per champion at levels 2, 5, 8 and 12. The trial counts completed casts, returns, summons, opened vents and first exposures. Set `MANATIDE_ARTIFACTS` to the screenshot directory and run `npm run capture:wave4` for the two lineups, four staged gameplay views, phone and mechanic showcase.

Run `npm run test:wave3` and `npm run sim:wave3`. The Shoals trial samples five 20-second routes per champion at each of four depths. It reports frame-weighted water exposure and attack rate, completed casts, currents and first contacts. Set `MANATIDE_ARTIFACTS` to the screenshot directory and run `npm run capture:wave3` for the lineups, water comparison, four staged gameplay views and phone frame.

Run `npm run test:wave2` and `npm run sim:wave2`. Set `MANATIDE_ARTIFACTS` to the screenshot directory for `node tools/capture-m4-wave2-plains.mjs`. The Plains trial samples five 20-second routes per champion at each of four depths. Each crack segment lights 1.12 seconds before it splits, with 135 ms between segments and at most one hit per path. Mid, Outer and Deep use four, six and eight segments every 13, 9 and 6.5 seconds respectively. A Mason can add a four-segment line. Landing clears both sources.

Run `npm run build:data`, `node tools/test-m4-pilot.mjs`, `node tools/sim-m4-pilot.mjs` and the full suite. For review, set `MANATIDE_ARTIFACTS` to a screenshot directory and run `node tools/capture-m4-pilot.mjs`. The staged frames show the live renderer. The sim measures short encounters at specified levels with first-card upgrades, without invulnerability. Neither replaces Wave 7 endurance tests.
