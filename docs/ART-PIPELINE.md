# From a single pose to a playable champion

## Generate

Use the built-in Codex image_gen tool once per subject. Use the prompt prefix, colour sentence and negative list in ART-STYLE.md. Include the champion’s silhouette, weapon, pose and spell source.

Check the [style guide](ART-STYLE.md) and inspect the returned PNG at full resolution. Record attempts and reasons in [the raw art log](../art-raw/README.md). Copy the chosen file, unedited, to `art-raw/<slug>.png` and save the exact request as `art-raw/<slug>.prompt.txt`. The raw directory stays out of the game distribution. The image generator is a creative step. Only processing from a saved input is reproducible.

## Process and repeat

Use Python 3.12 with Pillow and Node 24. Run from the repo root. Single-dex mode writes all six runtime PNGs and opts that creature into the pipeline. Dex 1 already has a complete recipe. Batch processing visits only records already opted in.

```sh
python tools/process-sprite.py --dex 1 --preview
python tools/process-sprite.py --dex 1 --frame 48 --subject-size 38 --palette-size 32 --outline --portrait-box 0.392 0.08 0.67 0.36 --motion feathers --exposure 0.98 --preview
python tools/process-sprite.py --all-bespoke --preview
npm run build
npm run test
```

For Dreadmire regulars use `python -B tools/process-sprite.py --foes --dex 156`. For hunters use `python -B tools/process-sprite.py --bosses --dex 163`. Substitute the intended dex number. Base creatures use plain `--dex` and scripted bosses use `--bosses`. The `boneRim` option lifts dark violet folds and separates pale bone from green light within the shared palette. Inspect feet, ribs and weapon tips in motion against water before running `npm run build:data` to refresh provenance and the offline cache.

For Cinderfang Peaks, use `python -B tools/process-sprite.py --foes --dex 176` for a new regular, `--bosses --dex 183` for a hunting mini-boss or `--dex 57` for a home regular. The `basaltRim` option cools shadows, preserves orange seams and uses a pale blue Hurt flash. Check weapon gaps and alternating feet at game scale over lava. Rebuild with `npm run build:data` after processing.

The optional positional input overrides the usual raw path for trials. Copy an approved input to its canonical location before committing. Settings persist in `art.options`. Use `--no-flip` or `--no-outline` to undo those switches. A fractional portrait box measures left, top, right and bottom inside the cropped, oriented silhouette. Delete the override or set it to null to restore the top 55% rule.

The processor estimates the key from four corner patches or accepts `--key "#FF00FF"`. Transparent corners allow alpha input. A green-weighted colour distance, edge pigment replacement and eight-connected components remove background noise. The default component floor is 64 source pixels, adjustable with `--min-pixels`. Up to eight large pieces survive. Inspect narrow bridges and holes near colours similar to the key.

Cells default to 48 px. Set `--frame` to a multiple of eight from 24 to 128. The processor enlarges the common cell in eight-pixel steps when a lunge or collapse needs extra room. Use `--subject-size` to set the longest side before outline, between 12 px and the requested cell size. The default leaves eight pixels for motion. A premultiplied box reduction with alpha cutoff 128 preserves coverage. A 5 × 5 sample grid inside each strongly reduced pixel favours bright metal and retains dark seams.

Use `--palette-size` to cap opaque colours across all actions and the portrait. The default is 28 and the processor accepts 8–32. Aim for 24–32. Ink, light, rim and spell energy have reserved slots. The remaining budget covers up to three shadow bands, a protected peak and an undithered maximum-coverage palette refined twice. The default one-pixel outline has an inner rim where a dark edge faces up or right. The bust fits a 36 px box before outline and sits in a 40 px portrait.

For fine adjustments, add `art.options.details.body` or `art.options.details.portrait` as a list of `[x, y, ["row", "row"]]` marks. Start from the outlined pose's upper left before placement in the cell. A dot leaves the pixel alone. Use `#` for ink, `+` for energy, `*` for light, `-` for rim and `!` for the nearest existing amber. Marks must lie on the figure. Clear and recheck them after changing size, flip, outline or crop. The recipe stores the rendered height separately from the collision size.

The five single-row actions use foot-relative coordinates. Ground stride alternates the lower halves. Flying bodies bob and lean. Two wind-up beats lead into a lunge and a three-frame coloured crescent. Hurt lights the fill and leaves the ink intact. Faint slumps, tips and sheds sparks above a held body. Broad beasts tip less to keep the head above the ground. The game uses the authored Hurt and Faint cells without a second white overlay.

For a concentrated spell, use `--flare COLUMN ROW` to replace the crescent with a three-beat flash. Measure from the outlined pose’s upper left, starting at zero. Choose a solid pixel inside a bright feature such as a staff crystal or conch. The flash follows that point through the lunge and sends a short ray to the right on the middle beat. Check that the point survives the crouch and that the flash clears the cell edge. Use only one of flare, bow or roots.

For sunlit art, `--exposure` (0.75–1.5) gives the centre of each sampled pixel more weight than the highlight, then scales the lit body colours. The portrait uses the same sampling weight at a fixed exposure of 1.06. Leaving the option absent keeps the original highlight bias and 1.22 body exposure. Compare bright armour and the small gaps between heads before placing accents.

Choose `--motion feathers` for wings trailing left, `spread` for high wings on both sides of a central head, `flight` for a low winged quadruped with a tail, or `necks` for three staggered heads with the tallest at centre. The wing offset diminishes at the shoulder. The outside heads lean against the middle head. Use `--motion standard` for a neutral pose.

For wider jaws or branching horns in `necks`, set `--neck-splits REAR FRONT TOP`. Count from zero at the upper left of the outlined pose. Choose two columns through gaps between heads and the first row belonging to the forward head. The outer heads reach out on alternate beats and the forward lunge stops at two pixels. Check the narrowest gap in Walk and Attack. Leave this option unset for the original Emerald Hydra sway.

For a drawn bow with a horizontal arrow, use `--bow NOCK ROW TIP UPPER LOWER GRIP` in the same coordinates. Give the nock column, shaft row, shared column of both string tips, upper and lower tip rows and grip column. The string springs forward and the arrow leaves the grip during Attack frames 3–5. Check the hand and both exposed lengths of string. Keep the lower limb of the bow outside the foot columns with `--stride-range`.

For continuous bat wings or a winged cape, try `--motion membrane`. It samples each destination row back into the original wing so the web stays closed during a lift. Both tips move while the shoulders stay anchored. The usual step applies to grounded figures. Check the raised and lowered tips against the hands in Walk and Attack.

Use `--motion swept` for a high wing trailing to the left of a fixed snout. It samples back into the upper left of the pose, keeping the web closed and the lower tail steady. This also works for the War Tyrant’s flag and the Elemental’s vents. It keeps a ground step on walkers and uses a shallow fall. Check where the moving edge meets the back and tail at the bottom of the stroke.

For swimmers, choose `--motion fin-left` for a fluke trailing on the left of the source pose or `--motion fin-right` for one below an extended arm on the right. The outer third of the tail rises and falls while the centre stays together. Both modes disable the alternating ground step. On hovering figures the same motion can lift a trailing hem or a curl of mist. Check that the moving edge clears the body at both extremes.

For a planted staff, shield or spear, use `--stride-range START STOP` to limit the ground step to the columns containing the feet. Count from zero at the left of the outlined pose and exclude the stop column. The default covers the full width. Check every Idle, Walk and Attack frame for seams after changing the framing.

For four groups of feet, use `--leg-splits A B C` to mark three gaps in the same coordinates, inside the stride range. The processor measures each group from its lowest pixel so a raised foreleg can still move. Diagonal pairs reach and lift together. Check the leg outlines at both extremes and keep tails, tusks and equipment outside the step. Use `--motion bound` for a running leap or `swept` to add movement to a high mane or trailing cloak. On hovering creatures such as Ashmane Nightmare, explicit leg splits animate the hooves above the shadow.

Use `--motion heavy` for a broad stance. The body compresses by two pixels on each footfall and keeps its weight on the ground. Set `--stride-range` inside hanging equipment, as on Breakwater Sentinel. For a coiled serpent, `--motion coil` bends the head and neck in opposite directions while the lower coil stays planted during Walk.

Use `--motion scuttle` with three leg splits for alternating rows of spider legs. Keep feet linked by a thread in one group. Check the silk during the deepest crouch. For a shielding tree, `--motion bough` raises and lowers the upper right branches while leaving the trunk planted. For a caster with a staff on the right, `--motion roots` grows three shoots from the ground during Attack. Check that the shoots meet the staff and restrict the stride to free feet.

For hovering constructs, use `--motion orrery` to rotate the ring assembly up to 12 degrees in either direction. Set `--flare` at the lens to level the rings during the cast. Use `--motion channel` for a horizontal beam with a trailing hem on the left. The caster dips during wind-up to preserve a one-pixel beam. Place the flare on the casting hand.

Use `--motion converge` for two stars cupped in outstretched hands. The outlined pose must be at least 24 px wide and 20 px high. Keep the hands in the outer thirds below the shoulders, with the stars about three quarters of the way down. Check that the palms stay attached and their lights meet on Attack frame 4. This motion supplies its own effect and cannot take a bow or flare.

## 96 × 96 boss variants

Each row of [the boss roster](../content/bosses.json) has a separate transparent pose in `art-raw/boss-<dex>-<slug>.png`. The [raw log](../art-raw/README.md) links to the prompts and the [recipes](../art-raw/boss-recipes.json) hold the processor settings. Edit the recipe to persist changes. Command-line overrides in boss mode apply only to that bake.

```sh
python -B tools/process-sprite.py --bosses --dex 50 --preview
python -B tools/process-sprite.py --bosses --all-bespoke
npm run build:data
npm run check:sprites
node tools/test-m2-p6b.mjs artifacts/boss-review
```

Boss mode reads the first 48 px Idle cell only to measure its silhouette bounds. It doubles that box and samples the new source directly, reserving one pixel for the outline. Premultiplied Lanczos colour sampling keeps fine details, and box coverage gives a hard alpha mask. Adjust exposure after checking the highlight contrast on every plane. Each of the five strips and the 96 px HUD portrait shares the same 32-colour budget. Boss mode writes only to `assets/creatures/boss-<dex>/` and the optional previews. It rejects any pose that crosses the frame margin.

The compiler doubles the cell and foot anchor to 96 × 96 and (48, 90). Timing, hit radius, height, shadow and hovering come from the ordinary species. The animator draws at 1.5× with two world units per pixel, retaining the original 288 × 288 destination. Capture tools should load `e.anim.dex` for the sheet and use `e.dex` for gameplay. The Phase 6B test compares the first frame bounds, inspects all 312 source and destination rectangles and captures a seeded Phase II encounter at two viewport sizes.

## Review before commit

1. Inspect `artifacts/previews/<slug>.png` at 100%. Check the native strips, enlarged portrait and 4× checker rows. Compare the printed pixel counts, silhouette bounds, palette and anchor. Check for a smooth loop, a readable attack and an intact last Faint image.
2. Tune the crop, key, outline, orientation or frame size before generating a replacement. Compare adjacent forms on both bright and dark terrain. Test both horizontal directions, the last-facing vertical turn, contact and death in Chrome.
3. Run the batch twice and check for a clean diff. The compiler reads actual PNG headers and the per-action timing in `art.sheets`. The checker decodes RGBA rows, verifies CRCs and checks alpha, palette, dimensions, anchors and nonempty frames. Run `python -B tools/test-process-sprite.py` separately for the temporary synthetic fixtures. The npm suite warns if Python or Pillow is missing.
4. Commit raw files, prompts, log, JSON, six PNGs, generated modules, provenance and offline inventory together. Keep the source flag during placeholder rebuilds. The placeholder manifest drops replaced paths.

## Batch art waves

Use [batch-status.json](../art-raw/batch-status.json) for progress across all 114 creatures. Append a wave with a fixed `target` of unfinished dex IDs for the group. Keep the five pilots on wave `null`. Work in ascension order and review earlier forms first. Add each accepted pair and its recipe to the [manifest](../art-raw/manifest.json) and [log](../art-raw/README.md). Count every returned image in `imagesGenerated`, including replacements. Include requests that produced no image in the attempt count and record the reason for each retry. Move an ID to `done` once the six outputs and the art flag agree. Update its row, the date and the totals.

For Waves 5b through 8, wait 15 seconds after a transient per-minute throttle and retry the same request up to three times per creature. Allow at least five seconds before the next creature after a throttle. Log each failure and retry in the raw log. Count these in `throttleRetries` separately from the single targeted quality retry allowed per creature.

Stop on a hard quota, a wait measured in minutes or hours, or three failed retries on one creature. Finish processing saved sources, record `quota-stopped` and copy the exact message into `quotaError`. Use `partial` for other interruptions. Save `remaining` as the target minus completed IDs. When resuming, compare the pending IDs with the live art flags and later waves. Verify completed hashes, process any pending source first and skip approved creatures. Preserve the earlier record when appending a continuation. Keep the exact approved roster in `tools/catalog-report.mjs` in sync and run the full build and tests at each stop.

After building, run the matching command in local Chrome and review the whole colour on all five planes.

|Wave|Roster|Command|
|---|---|---|
|1|[White](art/m2-wave1-white.png)|`node tools/white-roster.mjs`|
|2|[Blue](art/m2-wave2-blue.png)|`node tools/blue-roster.mjs`|
|3|[Black](art/m2-wave3-black.png)|`node tools/black-roster.mjs`|
|4|[Red](art/m2-wave4-red.png)|`node tools/red-roster.mjs`|
|5|Green, 5 of 15 at the first stop|See Wave 5b for the current sheet|
|5b|[Green, 15 of 15](art/m2-wave5-green.png)|`node tools/green-roster.mjs`|
|6|[Allied Guilds, 19 of 19](art/m2-wave6-allied-guilds.png)|`node tools/allied-guilds-roster.mjs`|
|7|[Enemy Guilds, 15 of 15](art/m2-wave7-enemy-guilds.png)|`node tools/enemy-guilds-roster.mjs`|
|8|[Colorless, 5 of 5](art/m2-wave8-colorless.png)|`node tools/colorless-roster.mjs`|

Wave 5 added #10 and #63–65 before a throttle at #66. Wave 5b finished #66–75. The Green sheet includes Emerald Hydra (#9) and checks for 15 entries with zero placeholder labels. All five mono-colour rosters are complete.

Wave 6 added the 19 standalone forms from Skycourt Knight (#76) through Goldleaf Unicorn (#94). The roster checks the five pairs (WU, UB, BR, RG and GW), 19 badges, 57 decoded images and zero placeholder labels.

Wave 7 added Pale War Cleric (#95) through Kelp Hydra (#109). The roster checks three standalone forms in each of WB, UR, BG, RW and GU, 15 badges, 45 decoded images and zero placeholder labels. All 34 guild members now have bespoke art.

Wave 8 completed the catalog with Stone Automaton (#110) through Firmament Titan (#114). The roster checks five large standalone forms, five Colorless badges, 15 decoded images and zero placeholder labels. The catalog is **114/114 bespoke with zero creature placeholders**. The batch manifest covers 109 entries. The five original pilots and all batch entries appear in [bespoke provenance](../assets/provenance-bespoke.json).

## Pilot findings and evidence

Review the [five source decisions](../art-raw/README.md), [action strips](art/m2-classic-showcase.png) and [Sunlit Plains battle](art/m2-classic-ingame.png). Keep empty space around every extremity. Separate weapons, wings and heads with gaps wide enough to survive a 35–38 px reduction. Budget distinct drawings for folding wings, a changing weapon angle and independent footfalls. One source pose limits all three.

Run `node tools/pilot-captures.mjs` with local headless Chrome. It checks mirrored pixels and vertical facing, then captures one live encounter per plane and a 48 px strip layout. The harness seeds enemy selection, applies two rewards through the level-up system, advances the clock to 164 seconds, spawns ranks and steps the game at 60 ticks per second. The game supplies the casts, hits, drops, numbers and HUD. The encounter is staged for legibility and cannot establish full-run balance.

Device scale 2 yields a 3648 × 3616 showcase and 2880 × 1824 battles. The primary pair is saved in both `artifacts/` and `docs/art/`. Additional planes and scale-1 review copies stay in `artifacts/`. The build checks all idle sheets and primary colours against the brightest floor, path and water base in each plane. Review props and overlapping effects in the captures as well.
