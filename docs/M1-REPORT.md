# ManaTide 0.1 · Milestone 1

The playable slice runs from a static origin with no external service or client package. Run `npm run serve` and open http://127.0.0.1:8000/. On a supported browser, the first successful worker install also caches the client for offline reload.

## Scope

The starting branch was manatide at 9148ca1. The tracked tree went from 18,756 files and about 198.35 MB to 844 files and about 14.43 MB. These are file lengths, excluding Git history, the untracked task brief, caches and smoke artifacts. The history still contains upstream files. With rename detection disabled the change comprises 18,085 deletions, 173 additions and 51 modifications. Replacements at existing paths count as modifications.

Removed the franchise catalog, 16,072 files under the old creature art tree, event art, extra forms, branded icons, maps, item images, regional and event names, old language packs, account and multiplayer services, connected menus, promotional systems, hosting configuration, platform wrappers and generated wiki. The full source inventory, decision ledger and reference ranges are in [M1-AUDIT.md](M1-AUDIT.md). Its three inline scripts all left with the old orientation gate, covering its definition, startup call and fullscreen handler. No compatibility stubs were introduced.

Retained and adapted the Canvas animation, stat groups, item effects, projectile simulation, terrain noise and paths, tile painting, procedural effects and licensed neutral effect sheets. The client implements local saves, keyboard, touch and gamepad input, synthesized music, fifteen automatic spell families, four upgrades per spell followed by spell ascension, six enemy tiers, five timed boss encounters, the Bestiary, five summoning pools, a Relic Shop, missions with one-time achievement rewards, an archive and eighteen Sanctum upgrades. No franchise-derived character, item, event, map, icon or branding art remains in the runtime.

## Pipeline

Six JSON sources define colours, creatures, spells, artifacts, planes including waves, and upgrades. Node validates the records, cross-references and colour edges. Two deterministic pixel-art generators create RGBA PNGs and an ICO with no external packages. The SHA-256 inventory is in assets/provenance-manatide.json. The compiler reads PNG headers, validates geometry and produces twelve checked-in data modules including separate English content strings. It also hashes the game files to version the same-origin offline cache. The hand-maintained UI catalog loads first. The loader builds indexes on G and resolves stable numeric dex IDs. The generated modules need no build or tooling in the browser.

See [CONTENT-PIPELINE.md](CONTENT-PIPELINE.md) for data editing and [ART-SPEC.md](ART-SPEC.md) for sheet geometry, timing and bespoke replacements.

|Dex|Familiar|Colour|Role|Starting spell|
|---:|---|---|---|---|
|1|Aurellin|White|healer|Helio Thread|
|2|Solvayne|White|shielder|Bell Relay|
|3|Skelune|Blue|ranged|Rimewake|
|4|Orivelle|Blue|beamer|Foam Spiral|
|5|Vesperlit|Black|summoner|Murk Siphon|
|6|Nocturnil|Black|zoner|Mire Choir|
|7|Kivrax|Red|charger|Kiln Spark|
|8|Vorrusk|Red|bomber|Coal Fan|
|9|Mossprig|Green|chase|Briar Loop|
|10|Bramblehold|Green|tank|Briar Loop|

The first member of each pair is a starter. Each pair ascends at level four. The runtime also supports solo records and a second transition at level eight.

## Verification

Used Node 24.21.0 on Windows. No install or external research was used. The sandboxed browser process exited before startup. The approved local headless Chrome invocation used a fresh profile under artifacts, a loopback HTTP server, an automatically allocated debugging port and Node WebSocket. Browser tests did not use a simulated DOM. A separate VM checks deterministic system behaviour.

Both `npm run build` and `npm run test` passed in the working tree and in an isolated export made with `git checkout-index --all --prefix=artifacts/release-check/` before adding this report. All 158 compared data, manifest and art files were byte-identical across those trees. Running `node tools/build-data.mjs` twice also left the data and offline hashes unchanged. `node --check` passed for all 57 .js and .mjs files. The full suite includes the following checks.

```text
gen-placeholder-sprites.mjs | 60 files
gen-placeholder-art.mjs | 81 files
English catalog OK | 483 literal calls
Data OK | 12 modules | 10 creatures | 18 spells | 70 artifacts
Originality OK (1435 terms)
Originality OK (1435 terms, repository strings)
Sprites OK | 10 creatures | 50 sheets
Facing OK | mirrored, vertical, disabled, eight rows, flash, silhouette, anchor
PASS parse | 44 JS files | two identical compiler passes
PASS attribution | README, pipeline, UTF-8, 179 asset hashes
PASS wheel | neutral, dual clamp, sparse tiers, 1/2/3-stage ascensions
PASS combat | 18 ascended spells, 15 kinds, 70 stack caps, gold, revival and 10 boss roles
```

The clean export produced the following output from the browser portion, also available via `npm run test:smoke`. The URL count varies with randomized choices and visible effects.

```text
PASS menu | credit bytes + links, Esc + click, 10 portraits, Sanctum, 70 icons, settings, missions, summon
Colour | Starter    | Move/flip | Spawn/hit | XP/Faint | Choice | Pause | Timer/menu
  W    | Aurellin   | PASS      | PASS      | PASS     | PASS   | PASS  | PASS
  U    | Skelune    | PASS      | PASS      | PASS     | PASS   | PASS  | PASS
  B    | Vesperlit  | PASS      | PASS      | PASS     | PASS   | PASS  | PASS
  R    | Kivrax     | PASS      | PASS      | PASS     | PASS   | PASS  | PASS
  G    | Mossprig   | PASS      | PASS      | PASS     | PASS   | PASS  | PASS
PASS extras | 5 planes, familiar ascension, Soul Orb purchase
PASS touch | Credits open, fit and close at 390 x 844
PASS offline | reload, saved progress and Bestiary
PASS browser diagnostics | 169 unique URLs | 0 errors, warnings, failures or off-origin requests
```

Each browser case starts with fresh local state, chooses a different colour, uses keyboard events and observes real spawns, hits, deaths, Faint and XP before applying a level-up. Only then does the harness advance G.Game.st.time to each boss slot and the overtime limit. Supplementary runs call G.Game.start for the other terrains and grant levels and gold for the shop and ascension checks. The CDP test checks touch in a mobile viewport and reloads with networking disabled. Five PNG captures are written to ignored artifacts/smoke. No physical controller, real phone, full-length balance run, alternate browser or stress test with 100 creatures was verified.

## Attribution and originality

LICENSE and NOTICE have no diff from the base. All existing THIRD_PARTY files, fonts and OFL notices are unchanged. THIRD_PARTY/README-MANATIDE.md explains the retained historical notices. CREDITS.md identifies the fork, remaining effects, MIT code, font sources, art changes and trademark disclaimer. The former overlay manifest retains 38 effect records. There are 141 generated asset records. The verifier checks their hashes.

The credit was derived from LICENSE. The automated check verifies U+00E9, both full Markdown links near the top of README and the pipeline guide, and the exact DOM credit, href, target, rel and unshortened link text in the main-menu Credits dialog. No external link was followed. The first Chrome audit caught an audio activation warning. Audio now starts after a user gesture. Other fixes covered clipped terrain props, player identification, fractional gold bonuses and offline caching.

Phase A resolved all 966 G.DEX names before deletion. The 1,210-entry franchise file also contains distinctive move, item, region and brand terms. Ordinary English move or item words were excluded. The second list contains 225 manually selected names and terms. Both originality modes passed. These finite lists cannot certify uniqueness against every published work or establish legal clearance.

## Deviations and limits

- The old run controller, account-oriented UI, save code, audio and related combat glue depended heavily on removed modules. They were reimplemented as smaller local systems. This changes timing, progression, targeting and presentation. It does not preserve every upstream feature or tuning detail. The original spell-family values and ladders, item mechanics, stat formulas, boss times and permanent perk prices were used as the basis. No no-op substitutes exist.
- Phase B used five starter records and the renderer fallback to verify boot. The sprite path changed during the terminology scrub. Phase E produced the non-art tables and validated their keys. Full header-based compilation followed Phase F art generation. The browser driver was introduced early for the required Phase B check.
- Six mana identities replace eighteen old affinities. The 18 booster slots are now three sets of six colour boosters with identical per-colour mechanics. The local shop opens from the run HUD. Achievement counters gate permanent relic unlocks. The old separate challenge and connected progression flows were consolidated into the boss waves, local mission rewards and shop. Boss clear or the 16-minute limit settles a run. Foil support is optional and no foil sheets ship.
- The screenshot and browser profile directories stay inside this repo. The original untracked CODEX_M1_PROMPT.md is excluded from source checks and commits. The repository scan exempts the historical and notice locations, the check configuration, the required guide credit, five unchanged font-provenance lines and the requested schema word “bespoke”, which contains a short brand substring. Visible game text is still checked against the name lists.
- Generic terrain and VFX names describe physical elements. They are separate from the six lowercase matchup IDs. The local development server serves the game subtree and required root files only. The smoke browser uses port zero so Chrome reserves a free port itself. Chrome required local execution outside the sandbox. No cloud backend or package download is involved.

## Milestone 2

1. Review the generated silhouettes with an artist. Add approved bespoke sets, per-file rights records, optional foil art and contact-sheet review for the AI-assisted art workflow.
2. Expand the roster past 100 using stable IDs. Add fixtures for mixed colours, extra summoning lines, three-stage families, crowded waves and device memory limits.
3. Play full runs for each colour. Tune boss health, targeting, support-role density, pierce, economy, unlock costs and ascension pacing. Test physical touch and gamepad controls and complete localization of direct interface labels before introducing another language.
