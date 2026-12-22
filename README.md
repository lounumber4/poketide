# ManaTide

PokéTide by Mnilax ([https://x.com/Mnilax](https://x.com/Mnilax)). Original repository: [https://github.com/Mnilax/poketide](https://github.com/Mnilax/poketide)

Lead a champion through five gothic planes and evade a growing horde while your spells fire automatically. Bring Mana Shards home to unlock Sanctum upgrades and summon more champions. The game is single-player and saves progress in this browser.

Version 0.2 includes 114 creatures, 15 three-stage starter lines, ten guilds, 13 bosses and 45 spells. Cycle the five starter cards or choose a surprise. Ascend at levels four and eight to collect new forms. Find the home planes of all 34 guild members and five Colorless creatures in the Bestiary. Each plane guarantees a rank 4 or higher summon within eight pulls.

## Play locally

With Node 24, run `node tools/serve.mjs` and open http://127.0.0.1:8000/. Move with WASD, arrows, a controller or a drag. Press Escape to pause. The static client needs no dependencies. English is the only included locale.

The first load stores the game for offline play when service workers are available. Survive five boss waves, collect XP and spend run gold on Soul Orbs. The final boss arrives at 15 minutes. Defeat all remaining bosses before 16 minutes. On a controller use the D-pad and A for menus, B or Start for pause, and X for a Soul Orb.

## Editing content

Edit the six files under [content](content/). Run `npm run build` to refresh art, data and the offline cache list, then `npm run test` for validation and the headless Chrome or Edge smoke test. No install step is needed. See the [content pipeline](docs/CONTENT-PIPELINE.md), [art specification](docs/ART-SPEC.md) and [Milestone 1 report](docs/M1-REPORT.md).

For custom creature art, see the [processing guide](docs/ART-PIPELINE.md) and [style guide](docs/ART-STYLE.md). Processing and the synthetic tests use Python 3.12 with Pillow. Playing and rebuilding checked-in assets only require Node.

The five opening champions are Cathedral Paladin, Moonlit Gargoyle, Crypt Lich, Obsidian Dragon and Rotwood Treant. See the [gothic sprite showcase](docs/art/m2-gothic-showcase.png), [Cathedral Close battle](docs/art/m2-gothic-ingame.png) and [source log](art-raw/README.md). The other 109 creatures use generated placeholders.

## Licensing

|Component|Terms|
|---|---|
|Modified game and original upstream code|[Visible Attribution License](LICENSE). Retain both visible links, identify changes and preserve the notices.|
|Creature sprites, portraits, items and plane art|Original generated ManaTide artwork. No predecessor creature artwork ships.|
|Original MIT engine components and pixelfx|[MIT notices](THIRD_PARTY/) and [credits](CREDITS.md)|
|Fonts|SIL OFL, see [font notices](assets/fonts/)|

See [NOTICE](NOTICE) and [CREDITS.md](CREDITS.md) for modifications, provenance and third-party terms.
