# Creature art contract

One folder per permanent numeric dex. Use the spelling and case below. The folder for dex 1 is `assets/creatures/1/`. A complete foil set lives in its `s/` subfolder. Do not zero-pad IDs.

|File|M1 frames|Frame holds at 60 ticks/s|Action|
|---|---:|---|---|
|Idle.png|4|12, 10, 12, 10|Breathing loop|
|Walk.png|4|6, 6, 6, 6|Step loop|
|Attack.png|5|4, 4, 5, 4, 5|Wind-up, cast, recovery|
|Hurt.png|2|5, 6|Brief flash and recoil|
|Faint.png|4|7, 7, 8, 10|Collapse and fade, hold last frame|
|portrait.png|1|Static|40 × 40 head or bust|

## Layout and rendering

- Use RGBA PNG with a transparent background for sheets. Place one animation in each file. Frames run left to right without gutters, margins between cells, packing rotation or resampling. The portrait may have an opaque backdrop. Use integer pixels, a one-pixel dark outline and a small light source above the left shoulder. Keep the eyes legible at native size.
- Target 48 × 48 for bespoke poses. Placeholder cells use 32 × 32 for small bodies and 48 × 48 for large. For future hand-authored sheets, use multiples of eight and allow space for horns, wings and cast effects. The image is exactly w × n pixels wide and h × r high. The compiler divides the PNG header dimensions by the declared frame and row counts and checks optional explicit w and h.
- Single-row art faces right. Direction indices 5, 6 and 7 mirror the frame about the foot anchor. Directions 1, 2 and 3 face right. Directions 0 and 4 retain the last horizontal facing. For symmetric or direction-independent artwork set `art.fl` to 0. Eight-row sheets never mirror. Row order is down, down-right, right, up-right, up, up-left, left, down-left. Other row counts are invalid.
- Anchors ax and ay are measured from the top left inside the cell. Half pixels are valid. Generated anchors are (16, 29) and (24, 45). The world draws two units per art pixel before scaling. Align the weight-bearing foot to the same point across all frames. Preserve this point below a hovering body. Shadows are separate, controlled by shadow 0, 1 or 2. Set hovering for flight. Hit flashes and silhouettes use the same anchor.
- Use the creature's palette from colors.json. Primary carries the silhouette, secondary shades it, accent picks out eyes or trim and dark separates overlapping limbs. Test on light and dark terrain. Avoid lettering, borrowed designs, watermarks and embedded UI.

## Switching to bespoke sheets

Use [the processor](ART-PIPELINE.md) for a complete set. It stores a reproducible recipe in `art.options` and all five action records in `art.sheets`. Each record supplies w, h, n, r, ax, ay and d. Use single-row RGBA8 images with binary alpha and identical cell dimensions and anchors across the set. An optional `art.foil` map has the same structure and uses a separate portrait. The five main actions are required for processed creatures. Optional Shoot and Charge fall back to Idle at runtime.

Aim for 24–32 opaque colours across the complete set, including the portrait and attack effects. Reserve the darkest ink for edges, separate two or three shadow values and light the upper and rear edges of dark cloth. The first Hurt cell carries its own flash. Keep the ink visible there and the body readable through the held Faint pose. The renderer skips the first Hurt cell with reduced motion enabled.

|Action|Frames|Holds at 60 ticks/s|
|---|---:|---|
|Idle|4|13, 8, 12, 9|
|Walk|6|5, 5, 6, 5, 5, 6|
|Attack|6|5, 4, 3, 3, 4, 5|
|Hurt|3|4, 4, 4|
|Faint|5|5, 5, 6, 6, 9|

For generated art choose source `placeholder`, size `small` or `large`, the primary palette ID and a silhouette. The five Colorless placeholders use four silhouette keys. See the switch in [the sprite generator](../tools/gen-placeholder-sprites.mjs) for supported shapes. Shared bodies use rank, equipment, species and colour to distinguish individual creatures. The generator skips bespoke records entirely. Remove superseded files when changing sets. Document the creator, usage rights, edits and source of replacement assets separately.

## Review

Run `npm run build` and `npm run check:sprites`. For a data-only update use `npm run build:data` followed by the same checks. Inspect the portrait, both horizontal facings, vertical turns, all animation transitions, nearby shadows and final collapse in the browser. Run `npm run test` for the wider smoke pass. Keep small source tests for each new body shape and review silhouettes together before expanding the roster.
