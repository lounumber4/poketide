# ManaTide content pipeline

PokéTide by Mnilax ([https://x.com/Mnilax](https://x.com/Mnilax)). Original repository: [https://github.com/Mnilax/poketide](https://github.com/Mnilax/poketide)

## Build and play

Use Node 24. The project runs without downloads or installed packages. From the repo root run `npm run build`, then `npm run test`. Start `npm run serve` and visit http://127.0.0.1:8000/. The browser reads the checked-in HTML, CSS, JavaScript and assets directly. Save data uses the local key `manatide.save`.

The full build generates sprites, generates other art, then compiles the six JSON files. Run `npm run build:data` alone if art has not changed. It reads every declared PNG, verifies frame geometry, writes the generated modules and updates the offline list. Run `npm run check:data` for a read-only comparison. Changing the shell, style, client code or a cached asset also changes the offline cache version. Regenerate before committing. Use the same Node version for byte comparisons.

## Where to edit

|Source in content/|Runtime data|Editing guidance|
|---|---|---|
|colors.json|types.js|Keep W, U, B, R, G, C order. Include both winning edges and the reasons. Reverse edges are weaknesses.|
|creatures.json|creatures.js, starters.js, evolutions.js, region-dex.js, sprites-meta.js|Add an unused positive integer dex, unique slug, original text, colours, stats, role, plane affinities and art contract.|
|spells.json|moves.js|Specify the spell colour, allowed learners, kind, numeric parameters, four ordered upgrades and ascended name and modifiers. C in learn makes a spell universal.|
|artifacts.json|items.js|Provide a stable ID, type, rarity, stack cap, description, flavour and stat deltas. Special effects have named hooks.|
|planes.json|regions.js, enemies.js|Specify plane order, path shape, palette, prop and density, unlock levels, card art, wave tiers and boss slots. Each plane needs at least one affiliated familiar.|
|upgrades.json|upgrades.js|Keep the perk IDs in sync with systems/sanctum.js and the icon map in main.js. Costs round to the nearest ten shards.|

### Add a familiar

1. Copy a record in creatures.json. Assign the next unused dex and keep existing numbers stable across releases. Numeric keys are saved, used as art folder names and indexed through G.DEX_BY. G.DEX remains the array for compatibility with engine code. G.getCreature reads by ID.
2. Give every member the same ordered ascension array, including itself. A solo record has one ID. A two- or three-stage line changes form at levels four and eight. Use a damaging starting spell that the creature can learn. One starter for each main colour appears in the first five choices. The last choice takes a random member.
3. Choose one of chase, charger, ranged, tank, healer, shielder, bomber, summoner, beamer, zoner, fan or jumper. Assign an optional tier from zero to five. Without a tier, the highest qualifying lower BST bound wins. An empty tier borrows the nearest available cast, preferring the lower tier on ties. Plane affinity influences both spawns and summoning pools.
4. Follow [the art contract](ART-SPEC.md). Build and inspect the familiar in the Bestiary and in a run. The M1 verification fixture deliberately expects ten entries. Update the fixture and smoke checks when increasing the release roster.

### Balance a run

G.Types uses lowercase IDs internally. Each main colour beats its next two neighbours and loses to the previous two. Raw 2 and 0.5 become 1.6 and 0.6 before multiplication against dual colours, clamped to 0.3 through 2.4. Equal and Colorless matches are neutral.

Spell ladder and ascended modifiers add count, pierce and stacks. Other modifiers multiply existing parameters. Adjust their displayed text when changing the numbers. A further upgrade after level five ascends the spell. The runtime builds learnable pools and indexes in js/core/catalog.js after all generated tables load.

Run stat bonuses add within a group. Percentage boosts multiply between groups and reductions multiply the remaining fraction. Use the supported fields in tools/schema.mjs. Named effects in js/systems/run-items.js read their parameters from artifacts.json. Update the description with the parameters. Locked items require a lifetime counter and a Mana Shard purchase. The archive excludes selected items from future rolls.

## Strings and distribution

English UI entries live in js/data/lang-en.js. The compiler walks display fields, sorts unique values and assigns text. followed by ten lowercase hexadecimal digits from SHA-1 of the UTF-8 text. On a prefix collision it hashes the text with a null separator and increasing counter. It writes lang-en-content.js and checks literal G.L calls against the merged catalogs. The UI catalog loads first. M1 ships English only. To add a locale, register the same keys through G.I18n.register before data initialization and set the document language. Translate direct menu labels and the static shell as well.

Run `npm run check:originality` before publishing. Whole-word names and the wider repository scan catch listed terms only. Review new names, artwork and permissions separately. Keep LICENSE, NOTICE, CREDITS.md, THIRD_PARTY and font notices together with the distribution. Preserve the visible README and Credits links. The local development server binds only to loopback and exposes the game files. The worker caches same-origin resources for subsequent offline launches.
