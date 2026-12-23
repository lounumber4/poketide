# ManaTide content pipeline

PokéTide by Mnilax ([https://x.com/Mnilax](https://x.com/Mnilax)). Original repository: [https://github.com/Mnilax/poketide](https://github.com/Mnilax/poketide)

## Build and play

Use Node 24. The project runs without downloads or installed packages. From the repo root run `npm run build`, then `npm run test`. Start `npm run serve` and visit http://127.0.0.1:8000/. The browser reads the checked-in HTML, CSS, JavaScript and assets directly. Save data uses the local key `manatide.save`.

The full build generates sprites, generates other art, then compiles the runtime JSON files. Run `npm run build:data` alone if art has not changed. It reads every declared PNG, verifies frame geometry, writes the generated modules and updates the offline list. Run `npm run check:data` for a read-only comparison. Changing the shell, style, client code or a cached asset also changes the offline cache version. Regenerate before committing. Use the same Node version for byte comparisons.

## Where to edit

|Source in content/|Runtime data|Editing guidance|
|---|---|---|
|colors.json|types.js, guilds.js|Keep W, U, B, R, G, C order in colors. Include both winning edges and the reasons. Reverse edges are weaknesses. Give each guild a canonical pair ID, motto and mechanic.|
|champions.json|champions.js, sprites-meta.js|Set the five starting champions, biographies, signature parameters, stat bonuses and portrait recipes.|
|creatures.json|creatures.js, starters.js, evolutions.js, region-dex.js, sprites-meta.js|Add an unused positive integer dex, unique slug, original text, colours, stats, role, plane affinities and art contract.|
|spells.json|moves.js|Specify the spell colour, allowed learners, kind, numeric parameters, four ordered upgrades and ascended name and modifiers. C in learn makes a spell universal.|
|artifacts.json|items.js|Provide a stable ID, type, rarity, stack cap, description, flavour and stat deltas. Special effects have named hooks.|
|planes.json|regions.js, enemies.js|Specify flavour, plane order, path shape, palette, prop and density, unlock levels, card art, wave tiers and boss slots. Keep stone, grass, water and detail ramps in terrain. Each plane needs at least one affiliated creature.|
|upgrades.json|upgrades.js|Keep the perk IDs in sync with systems/sanctum.js and the icon map in main.js. Costs round to the nearest ten shards.|

### Starting champions

The picker uses `G.STARTERS` in catalog order. Stable IDs 1001–1005 share the creature lookup and sprite cache. The five champions keep their identities as they level. Each signature uses the existing spell ranks and is offered only to its owner. The `colors` array controls which other spells they can learn.

The [source log](../art-raw/README.md) links each full-body image and its prompt. Run `python tools/process-sprite.py --champions --all-bespoke` to bake the five sets or replace `--all-bespoke` with `--dex 1001` for just Sylvara. Run `npm run build:data` to update geometry, asset hashes, translations and the offline manifest. The picker supplies the gradient behind each transparent 96×96 portrait.

### Add a creature

1. Copy a record in creatures.json. Assign the next unused dex and keep existing numbers stable across releases. Numeric keys are saved, used as art folder names and indexed through G.DEX_BY. G.DEX remains the array for compatibility with engine code. G.getCreature reads by ID.
2. Give every member the same ordered ascension array, including itself. A solo record has one ID. Each legacy starter begins a three-stage line that changes form at levels four and eight. Use a damaging starting spell with the same colours. The legacy starter pools remain available for saved IDs, simulations and summons. Starting a run, ascending and summoning add champions to the collection. The Bestiary uses saved ownership, static portraits and a sticky colour or guild filter.
3. Choose a role from tools/budget.mjs and a tier from zero to five. Use the stat budget below. Mark every rank 5 creature as a boss. Give each guild creature its pair ID, a keyword from each colour and its guild spell. A gold spell requires both colours to learn. Its first colour determines the attacking matchup and effect tint. Both defending colours enter the usual multiplication. A guild champion also learns each constituent colour's spells.
4. Follow [the art contract](ART-SPEC.md). Build and inspect the creature in the Bestiary and in a run. Run `node tools/catalog-report.mjs` to check coverage, name distance, boss slots and reachability against the same pools the compiler uses.

### Stat budget and distribution

The schema enforces `budget(rarity,role,tier,titan)` for IDs above 10. The ten original builds keep their tuned attributes. Emerald Hydra retains the earlier adjustment from 384 to 385 to meet the lower bound of tier 2.

|Rank|HP|Speed|Power|
|---|---:|---:|---:|
|1|100|104|1.09|
|2|109|108|1.17|
|3|122|110|1.29|
|4|133|114|1.40|
|5|149|116|1.49|

Add the role vector from tools/budget.mjs. For example a charger trades 9 HP for 9 speed and 0.02 power. Rank 5 tanks use 1.53 final power so the last form improves on Emerald Ridge Hydra. BST is a tier score. Start at 302, 341, 393, 451, 496 or 533, add 11 per rank after the first, then add the rounded tenths of role-adjusted power above 1 before the tank adjustment. Colorless titans gain 30. The schema checks the result against the plane wave interval. Enemy HP, speed and damage still come from the wave.

The compiler selects regular enemies by tier and affinity or matching colour. An empty local pool borrows from neighbouring planes in wheel order. Rank 5 encounters use the same local rule within the five timed BST windows. Only the two astral titans qualify at minute 15. Three live specialists per role can act at once, including healers, shielders and summoners. Extra regulars chase. Each affiliated creature has summon weight 12, 8, 5, 2 or 1 by rank. After seven misses in one plane the next paid draw there restricts the pool to ranks 4 and 5. A qualifying draw resets that plane's counter, including duplicates.

### Balance a run

G.Types uses lowercase IDs internally. Each main colour beats its next two neighbours and loses to the previous two. Raw 2 and 0.5 become 1.6 and 0.6 before multiplication against dual colours, clamped to 0.3 through 2.4. Equal and Colorless matches are neutral.

Spell ladder and ascended modifiers add count, pierce and stacks. Other modifiers multiply existing parameters. Adjust their displayed text when changing the numbers. A further upgrade after level five ascends the spell. The runtime builds learnable pools and indexes in js/core/catalog.js after all generated tables load.

Run stat bonuses add within a group. Percentage boosts multiply between groups and reductions multiply the remaining fraction. Use the supported fields in tools/schema.mjs. Named effects in js/systems/run-items.js read their parameters from artifacts.json. Update the description with the parameters. Locked items require a lifetime counter and a Mana Shard purchase. The archive excludes selected items from future rolls.

## Strings and distribution

English UI entries live in js/data/lang-en.js. The compiler walks display fields, sorts unique values and assigns text. followed by ten lowercase hexadecimal digits from SHA-1 of the UTF-8 text. On a prefix collision it hashes the text with a null separator and increasing counter. It writes lang-en-content.js and checks literal G.L calls against the merged catalogs. The UI catalog loads first. M1 ships English only. To add a locale, register the same keys through G.I18n.register before data initialization and set the document language. Translate direct menu labels and the static shell as well.

Run `npm run check:originality` before publishing. Whole-word names and the wider repository scan catch listed terms only. Review new names, artwork and permissions separately. Keep LICENSE, NOTICE, CREDITS.md, THIRD_PARTY and font notices together with the distribution. Preserve the visible README and Credits links. The local development server binds only to loopback and exposes the game files. The worker caches same-origin resources for subsequent offline launches.

## Classic catalog checks

[themes.json](../content/themes.json) supplies development rules to `node tools/catalog-report.mjs` in `npm run test`. The first creature type must be an allowed family for at least one constituent colour and must occur in the archetype. The report counts distinct primary types among the single-colour records. Each colour needs three or more. It checks slugs, names, titles, archetypes, types, keywords, flavour and silhouettes for forbidden vocabulary. Only Black and guilds that include Black can use horror imagery. Reserve vampires for Black alone (three maximum) and any gargoyle for a Colorless construct (one maximum).

The 114 stable IDs cover 75 single-colour creatures, 34 members of ten guilds and five Colorless creatures. Fifteen starter lines and 13 bosses share the same summon and wave tables. All 45 spells keep their saved IDs and learning rules when their displayed names change. Older IDs may differ from their current labels.

Use classic creature types with a distinctive qualifier. The species list already includes the bare name “Golem”. Dex 110 and 112 use Stone Automaton and Clay Colossus to avoid that collision, including in their type labels. Review move, item and place names as well. The franchise term lists cover known names only. In the card list, put invented proper nouns above the exact-name marker. Below it, titles are compared against complete display names and epithets after case, punctuation and space folding. This allows common words within new names. The catalog report checks spacing, inflections and edit distance separately.

The build runs tools/check-contrast.mjs. It computes linear sRGB luminance and divides the brighter value plus 0.05 by the darker value plus 0.05. For each plane it uses the brightest floor, path or body of water and tests every primary colour (minimum 4:1) and every Idle sheet's opaque 90th percentile (minimum 3:1). This is a sprite highlight check. Inspect dense combat against prop edges, foam and cracks separately in the browser.
