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
- Use 32 × 32 cells for small art and 48 × 48 for large. For future hand-authored sheets, use multiples of eight and allow space for horns, wings and cast effects. The image is exactly w × n pixels wide and h × r high. The compiler divides the PNG header dimensions by the declared frame and row counts and checks optional explicit w and h.
- Single-row art faces right. Direction indices 5, 6 and 7 mirror the frame about the foot anchor. Directions 1, 2 and 3 face right. Directions 0 and 4 retain the last horizontal facing. For symmetric or direction-independent artwork set `art.fl` to 0. Eight-row sheets never mirror. Row order is down, down-right, right, up-right, up, up-left, left, down-left. Other row counts are invalid.
- Anchors ax and ay are measured from the top left inside the cell. Half pixels are valid. Generated anchors are (16, 29) and (24, 45). The world draws two units per art pixel before scaling. Align the weight-bearing foot to the same point across all frames. Preserve this point below a hovering body. Shadows are separate, controlled by shadow 0, 1 or 2. Set hovering for flight. Hit flashes and silhouettes use the same anchor.
- Use the creature's palette from colors.json. Primary carries the silhouette, secondary shades it, accent picks out eyes or trim and dark separates overlapping limbs. Test on light and dark terrain. Avoid lettering, borrowed designs, watermarks and embedded UI.

## Switching to bespoke sheets

Replace the files and change the art object in creatures.json before running a generator. This example describes a 128 × 32 idle image and a 128 × 32 walk image. Add entries for Attack, Hurt and Faint using the timing table for a full set. Optional Shoot and Charge follow the same shape. At least Idle or Walk is required. Missing actions fall back to Idle and then Walk.

```json
{
  "source": "bespoke",
  "size": "small",
  "sheets": {
    "Idle": {"n": 4, "r": 1, "ax": 16, "ay": 29, "d": [12, 10, 12, 10]},
    "Walk": {"n": 4, "r": 1, "ax": 16, "ay": 29, "d": [6, 6, 6, 6]}
  }
}
```

Use one positive duration per frame. An optional `art.foil` map has the same structure as sheets and requires its own portrait. Supply matching animation names. Foil files are never generated. The renderer can show a silhouette while a portrait is unavailable. A missing declared file still fails validation.

For generated art choose source `placeholder`, size `small` or `large`, the primary palette ID and a silhouette. Available shapes are fox, sentinel, ray, drake, wisp, oracle, raptor, brute, stag, ancient, knight, mage, skull, imp, mer, bird, bat, horse, lion, spider, shell, hydra, serpent, titan and colossus. The generator skips bespoke records entirely. Remove superseded files when changing sets. Document the creator, usage rights, edits and source of replacement assets separately.

## Review

Run `npm run build` and `npm run check:sprites`. For a data-only update use `npm run build:data` followed by the same checks. Inspect the portrait, both horizontal facings, vertical turns, all animation transitions, nearby shadows and final collapse in the browser. Run `npm run test` for the wider smoke pass. Keep small source tests for each new body shape and review silhouettes together before expanding the roster.
