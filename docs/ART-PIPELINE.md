# From a single pose to a playable champion

## Generate

Use the built-in Codex image_gen tool once per subject. Use the prompt prefix, colour sentence and negative list in ART-STYLE.md. Include the champion’s silhouette, weapon, pose and spell source.

Check the [style guide](ART-STYLE.md) and inspect the returned PNG at full resolution. Record attempts and reasons in [the raw art log](../art-raw/README.md). Copy the chosen file, unedited, to `art-raw/<slug>.png` and save the exact request as `art-raw/<slug>.prompt.txt`. The raw directory stays out of the game distribution. The image generator is a creative step. Only processing from a saved input is reproducible.

## Process and repeat

Use Python 3.12 with Pillow and Node 24. Run from the repo root. The first command opts dex 1 into the pipeline and overwrites that creature's six runtime PNGs. Batch processing visits only records already opted in.

```sh
python tools/process-sprite.py --dex 1 --preview
python tools/process-sprite.py --dex 1 --frame 40 --palette-size 24 --outline --portrait-box 0.30 0 1 0.72 --preview
python tools/process-sprite.py --all-bespoke --preview
npm run build
npm run test
```

The optional positional input overrides the usual raw path for trials. Copy an approved input to its canonical location before committing. Settings persist in `art.options`. Use `--no-flip` or `--no-outline` to undo those switches. A fractional portrait box measures left, top, right and bottom inside the cropped, oriented silhouette. Delete the override or set it to null to restore the top 55% rule.

The processor estimates the key from four corner patches or accepts `--key "#FF00FF"`. Transparent corners allow alpha input. A green-weighted colour distance, edge pigment replacement and eight-connected components remove background noise. The default component floor is 64 source pixels, adjustable with `--min-pixels`. Up to eight large pieces survive. Inspect narrow bridges and holes near colours similar to the key.

A premultiplied box reduction targets the requested cell minus eight pixels. The alpha cutoff is 128. The body and portrait share an adaptive, undithered palette of 24 opaque colours by default, including ink and two strike tones. The optional outline adds ink along exposed light edges. Cells start at 32 or 48 by size class. Try 40 or 56 for complex silhouettes. The processor expands all cells together by multiples of eight for the widest lunge or collapse. The recorded frame request remains the starting size for subsequent builds.

The five single-row actions use relative foot coordinates and nearest-neighbour pose changes. Ground stride offsets alternate between lower body halves. Flying bodies bob and lean. Attack has two wind-up beats, a lunge, a streak and a recovery. Hurt starts with a silhouette flash. Faint rotates and compresses before controlled pixel loss. The final pose stays visible. These are motions from one pose. Articulated hands, wing joints and changes of perspective need authored poses.

## Review before commit

1. Inspect `artifacts/previews/<slug>.png` at 100%. Check the native strips, enlarged portrait and 4× checker rows. Compare the printed pixel counts, silhouette bounds, palette and anchor. Check for a smooth loop, a readable attack and an intact last Faint image.
2. Tune the crop, key, outline, orientation or frame size before generating a replacement. Compare adjacent forms on both bright and dark terrain. Test both horizontal directions, the last-facing vertical turn, contact and death in Chrome.
3. Run the batch twice and check for a clean diff. The compiler reads actual PNG headers and the per-action timing in `art.sheets`. The checker decodes RGBA rows, verifies CRCs and checks alpha, palette, dimensions, anchors and nonempty frames. Run `python -B tools/test-process-sprite.py` separately for the temporary synthetic fixtures. The npm suite warns if Python or Pillow is missing.
4. Commit raw files, prompts, log, JSON, six PNGs, generated modules, provenance and offline inventory together. Keep the source flag during placeholder rebuilds. The placeholder manifest drops replaced paths.

## Batch plan after the five starters

Review 10 remaining starter families in colour groups, 30 creatures. Extend the five pilot families with 10 higher forms. Then cover 30 solo mono-colour creatures, 34 guild members in pairs of guilds and the five Colorless creatures last. That leaves 109 individual sources after the pilot. Pause at each group to compare the complete family, confirm native legibility in crowded waves, run the suite and review generation cost before continuing. Keep placeholders for unapproved subjects.

## Pilot findings and evidence

The final reduction combines box coverage with a smaller centre sample for seams and eye highlights. Maximum coverage with two clustering passes keeps rare colours. The 40 px request yields a 32 px subject before outline and padding. Separate body metrics preserve the original small collision radius. Check the recorded crop per creature in content/creatures.json. Ask for a wider plain margin on long tails and one enlarged eye highlight on profiles in the next batch. Consider separate poses for wing flex and quadruped footfalls before extending the largest lines.

Run `node tools/pilot-captures.mjs` with local headless Chrome available. It verifies actual canvas pixels for the five facings, takes a battle capture, then renders the strip layout in Chrome. It uses device scale 2 and saves both PNGs under artifacts and docs/art. The battle uses the real game loop, two level rewards, an advanced clock, a mixed crowd and two dex 3 enemies from the cathedral pool. Enemy selection and damage vary on each run. The captured screen is a staged gameplay test. It does not measure a full run's balance. The showcase assumes the five pilot sheets have 48 px cells.
