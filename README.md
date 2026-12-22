# ManaTide

PokéTide by Mnilax ([https://x.com/Mnilax](https://x.com/Mnilax)). Original repository: [https://github.com/Mnilax/poketide](https://github.com/Mnilax/poketide)

Cross the Sunlit Plains, Sapphire Shoals, Dreadmire Swamp, Cinderfang Peaks and Elderwood Forest. Lead a champion past the horde while your spells fire automatically. Bring Mana Shards home to unlock Sanctum upgrades and summon more champions.

Sign in with an email and password to sync progress across devices. Creating an account imports existing local progress. Each account keeps its own offline save in this browser. Use **Sign Out** on the main menu to switch accounts. **Credits** is available before sign-in and from the main menu.

Move farther from the starting point to raise your Depth Level. Reach Depth Lv. 5 on Sunlit Plains to open Sapphire Shoals, then reach Lv. 10, 15 and 20 on successive planes. Your best depth counts even if you retreat or fall.

Version 0.2 includes 114 creatures, 15 three-stage starter lines, ten guilds, 13 bosses and 45 spells. Cycle the five starter cards or choose a surprise. Ascend at levels four and eight to collect new forms. Find the home planes of all 34 guild members and five Colorless creatures in the Bestiary. Each plane guarantees a rank 4 or higher summon within eight pulls.

## Play locally

With Node 24, run `node tools/serve.mjs` and open http://127.0.0.1:8000/. Move with WASD, arrows, a controller or a drag. Press Escape to pause. The static client needs no dependencies. English is the only included locale.

The first load stores the game for offline play when service workers are available. Sign in online once, then stay signed in to play offline. Pending saves sync when you reconnect. Dodge the growing rings and move away before they fill. Tap the Soul Orb counter or press X on a controller to ping the nearest Reliquary. Walk up to a chest and choose a relic to spend your Soul Orbs. Chests farther from the starting point offer rarer relics and restore health. Boss chests are free.

Survive five boss waves and collect XP. The final boss arrives at 15 minutes. Defeat all remaining bosses before 16 minutes. On a controller use the D-pad and A for menus and B or Start for pause.

## Editing content

The client uses `https://manatide-api.manatide.workers.dev` by default. Set `window.__MANATIDE_API_URL` or the `manatide.apiUrl` local storage entry to point at a development Worker. Browser tests use the checked-in Worker with an in-memory SQLite database on loopback. Run `npm run test:m5` for account and depth tests or `npm run capture:m5` to refresh the [account gate](docs/art/m5-account-gate.png) and [plane selector](docs/art/m5-plane-unlocks.png) screenshots.

Edit the six runtime catalogs and [theme rules](content/themes.json) under [content](content/). Run `npm run build` to refresh art, data and the offline cache list, then `npm run test` for validation and the headless Chrome or Edge smoke test. No install step is needed. See the [content pipeline](docs/CONTENT-PIPELINE.md), [art specification](docs/ART-SPEC.md) and [Milestone 1 report](docs/M1-REPORT.md).

For custom creature art, see the [processing guide](docs/ART-PIPELINE.md) and [style guide](docs/ART-STYLE.md). Processing and the synthetic tests use Python 3.12 with Pillow. Playing and rebuilding checked-in assets only require Node.

The five opening champions are Radiant Seraph, Azure Sphinx, Crypt Lich, Obsidian Dragon and Emerald Hydra. See the [five action strips and portraits](docs/art/m2-classic-showcase.png), [battle on Sunlit Plains](docs/art/m2-classic-ingame.png) and [source log](art-raw/README.md). The [White](docs/art/m2-wave1-white.png), [Blue](docs/art/m2-wave2-blue.png), [Black](docs/art/m2-wave3-black.png), [Red](docs/art/m2-wave4-red.png) and [Green](docs/art/m2-wave5-green.png) rosters are complete. All 75 mono-colour creatures, 19 [Allied Guilds members](docs/art/m2-wave6-allied-guilds.png) and 15 [Enemy Guilds members](docs/art/m2-wave7-enemy-guilds.png) have bespoke art. Only the five Colorless creatures still use generated placeholders.

## Licensing

|Component|Terms|
|---|---|
|Modified game and original upstream code|[Visible Attribution License](LICENSE). Retain both visible links, identify changes and preserve the notices.|
|Creature sprites, portraits, items and plane art|Original generated ManaTide artwork. No predecessor creature artwork ships.|
|Original MIT engine components and pixelfx|[MIT notices](THIRD_PARTY/) and [credits](CREDITS.md)|
|Fonts|SIL OFL, see [font notices](assets/fonts/)|

See [NOTICE](NOTICE) and [CREDITS.md](CREDITS.md) for modifications, provenance and third-party terms.
