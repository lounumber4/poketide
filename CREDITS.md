# Credits

## ManaTide changes

Modified fork of Pok?Tide by Mnilax. The local client replaces connected services, creatures, lore, art and progression. SpriteCollab and PokeAPI content was removed. Historical notices remain in THIRD_PARTY.

## Project art

Procedural terrain and spell effects adapted from the Pok?Tide team. The original ManaTide pilot poses were generated with Codex image_gen from the [recorded briefs](art-raw/README.md). The local Pillow processor produces the portraits and animation sheets. See assets/provenance-bespoke.json for the pilot inventory and assets/provenance-manatide.json for locally generated placeholders, icons and landscapes.

## Trademarks

All trademarks belong to their respective owners. This original five-colour fantasy game is independent and has no endorsement from any trademark holder.

## Font

[Pixelify Sans](https://github.com/eifetx/Pixelify-Sans), SIL Open Font License 1.1.
The license is in assets/fonts/OFL.txt. The game uses the modified font
"Pixelify PS", with redesigned numerals for readability (tools/make_font.py).

Cyrillic letters use Fusion Pixel Font 12px Proportional (Cyrillic subset), Copyright (c) 2022 TakWolf (https://takwolf.com),
SIL Open Font License 1.1. Source: https://github.com/TakWolf/fusion-pixel-font/releases/tag/2026.09.01.
The license is in assets/fonts/OFL-Fusion-Pixel.txt, upstream component notices in assets/fonts/Fusion-Pixel-LICENSES/.
The subset is renamed "PokeTide Cyrillic"; source, hashes and the rebuild tool are recorded in assets/fonts/font-provenance.json
(tools/font-subset-cyrillic.mjs).

The previous Cyrillic subset of [Tiny5](https://github.com/Gissio/font_tiny5), SIL Open Font License 1.1, is still shipped
for pages cached before 1.15b. The license is in assets/fonts/OFL-Tiny5.txt.

Nunito is distributed under assets/fonts/OFL-Nunito.txt.

## CJK interface font (local patch 1.1c)

Fusion Pixel Font 12px Monospaced, Copyright (c) 2022 TakWolf (https://takwolf.com).
Source: https://github.com/TakWolf/fusion-pixel-font/releases/tag/2026.09.01
Pinned source commit: `51c6d2d54b0dc425dca3c60901d5c969bd101c79`.
Distributed under SIL Open Font License 1.1; see `assets/fonts/OFL-Fusion-Pixel.txt`.
Upstream component notices for Ark Pixel Font, Cubic 11 / M+ and Galmuri are preserved in `assets/fonts/Fusion-Pixel-LICENSES/`.
Local subsets and hashes: `assets/fonts/cjk-provenance.json`; rebuild with `tools/font-subset.mjs`.
Nickname coverage includes the 3500-character level-one common Chinese table, hiragana/katakana, halfwidth kana and Katakana Phonetic Extensions.
The sixteen small Ainu katakana are locally derived from the upstream katakana outlines at 80% scale, snapped to the original pixel grid. The modified font families are renamed PokeTide CJK; all upstream copyright/license records are retained.
Character-list reference: https://github.com/shengdoushi/common-standard-chinese-characters-table/blob/d9b599a9c9cc0dd2d58cad829e285bc780cd4451/level-1.txt

## Effect sheets

The retained hit, level, ascension, summon, pickup, rift, boss and chest sheets under assets/vfx are rendered from pixelfx
(https://github.com/patch-gg/pixelfx, MIT, Copyright (c) 2026 Patch, Copyright (c) 2026 Hugo Duprez), several of whose
effects adapt Sprite Fusion's open-source pixel art VFX (MIT, Copyright (c) 2026 Hugo Duprez). Details, the sheet-by-sheet
sources and the full license are in THIRD_PARTY/pixelfx.

## Third-party code

PokéTide is partly based on pokesurvivor (MIT). The MIT licence text and its copyright notice are in THIRD_PARTY/ORIGINAL-LICENSE.
