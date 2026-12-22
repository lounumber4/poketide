# ManaTide raw art log

Each accepted image comes from Codex's built-in image_gen tool. A matching .prompt.txt stores the exact prompt. The raw image is the source for the deterministic local Pillow processor described in [the pipeline](../docs/ART-PIPELINE.md). These files are development sources. Only the reduced sheets and portraits ship in the offline game.

## Wave 1 · Mono-White

On 22 December 2026 I made 15 separate text requests through the built-in image_gen tool for 14 creatures. I used the five approved pilots as visual references and checked each earlier form at full and play size before generating its successor. No quota or rate limit interrupted the wave. Radiant Seraph anchors the first line and retains its pilot art.

The [roster](../docs/art/m2-wave1-white.png) shows all 15 White creatures. The [tracker](batch-status.json) covers all 114 creatures. The [manifest](manifest.json) records the accepted sources, hashes, processor settings and review notes for the 14 new entries. In the table, each name links to its unedited source and each title to its exact prompt.

|Dex|Name · title|Archetype|Line · stage|Size|Role|Attempts|Subject limit|Review|
|---:|---|---|---|---|---|---:|---:|---|
|2|[Radiant High Seraph](radiant-high-seraph.png) · [Shield of the Vanguard](radiant-high-seraph.prompt.txt)|angel|1 → 2 → 11 · 2/3|large|shielder|1|37 px|The kite shield and low sword change the guard. The gold wing nearly touches the plume. Ink restores the visor and defines the blue stone.|
|11|[Radiant Archangel](radiant-archangel.png) · [Keeper of the High Sun](radiant-archangel.prompt.txt)|angel|1 → 2 → 11 · 3/3|large|shielder|1|36 px|The paired upper wings rise together above a still lower pair. The sun crown reads best in the bust. The sword crosses the attack arc.|
|12|[Sunfield Squire](sunfield-squire.png) · [Runner of the Relay](sunfield-squire.prompt.txt)|soldier|12 → 13 → 14 · 1/3|small|chase|1|36 px|The running step, blue scarf and buckler read well. The satchel and cheek lose detail. A bright eye separates face and helmet.|
|13|[Sunfield Knight](sunfield-knight.png) · [First Lance of the Guard](sunfield-knight.prompt.txt)|knight|12 → 13 → 14 · 2/3|small|charger|1|37 px|The long lance leaves a low, wide body. Its tip stays inside the cell during the lunge. The plume and chevron carry the line.|
|14|[Sunfield High Paladin](sunfield-high-paladin.png) · [The Walking Rampart](sunfield-high-paladin.prompt.txt)|paladin|12 → 13 → 14 · 3/3|large|tank|2|36 px|The blue pavise and broad shoulders carry the final stage. The maul clears the boot but still lies against the cloak. Its bright face helps.|
|15|[Wheatcrest Griffin](wheatcrest-griffin.png) · [Hunter of the Tall Grass](wheatcrest-griffin.prompt.txt)|griffin|15 → 16 → 17 · 1/3|small|jumper|1|33 px|The diving pose keeps the eagle head ahead of the wings. The tail tuft can touch the feathers on a downbeat. Talons simplify to hooks.|
|16|[Goldpinion Griffin](goldpinion-griffin.png) · [Captain of the Eyrie](goldpinion-griffin.prompt.txt)|griffin|15 → 16 → 17 · 2/3|small|fan|1|35 px|The upright stance and brass fan separate the captain from the two diving forms. Blue chest plates lose saturation in the small pose.|
|17|[Crowned Archgriffin](crowned-archgriffin.png) · [Lord of the High Roost](crowned-archgriffin.prompt.txt)|griffin|15 → 16 → 17 · 3/3|large|beamer|1|36 px|Blue wing bands, crown and open beak distinguish this dive from the first form. The crystal is much clearer in the bust.|
|18|[Silverstride Pegasus](silverstride-pegasus.png) · [Courier of the Open Sky](silverstride-pegasus.prompt.txt)|pegasus|Solo · 1/1|small|chase|1|36 px|The extended gallop and steel-blue wing read as a single fast sweep. The folded foreleg nearly meets the belly at native size.|
|19|[Daybreak Field Cleric](daybreak-field-cleric.png) · [Keeper of the Wells](daybreak-field-cleric.prompt.txt)|cleric|Solo · 1/1|small|healer|1|37 px|The water drop and blue mantle stand out on the Plains. The book shrinks to a few dark pixels. The staff stays straight during the step.|
|20|[Ivory Plains Lion](ivory-plains-lion.png) · [Pride of the East Road](ivory-plains-lion.prompt.txt)|lion|Solo · 1/1|small|charger|1|36 px|The roar, tuft and gold mane read distinctly. Ink and bright teeth keep the muzzle open. The hind paws move together.|
|21|[Sunwheel Sentinel](sunwheel-sentinel.png) · [Keeper of the Boundary](sunwheel-sentinel.prompt.txt)|sentinel|Solo · 1/1|large|zoner|1|39 px|The round sun shield separates him from the Paladin. The dark spear shaft recedes on dark ground. The bright spearhead remains visible.|
|22|[Skydale Unicorn](skydale-unicorn.png) · [Lance of the Wind](skydale-unicorn.prompt.txt)|unicorn|Solo · 1/1|large|jumper|1|39 px|The rearing pose and long gold horn separate the Unicorn from the Pegasus. Fine spiral bands merge into the lit edge.|
|23|[Bannerhold Marshal](bannerhold-marshal.png) · [Voice of the White Host](bannerhold-marshal.prompt.txt)|soldier|Solo · 1/1|large|summoner|1|36 px|The pennant lifts as he points. The beard reads best in the bust. The rear boot stays with the pole while the other steps.|

**One retry.** The first High Paladin's weapon overlapped the cloak and a generic weapon term in its prompt matched the originality denylist. I requested a square-headed maul with more clearance. I kept the second image for its clearer shield chevron and bright hammer face against the blue cloth. Some overlap remains. Both the chosen prompt and the art log go through the regular scans.

**Source review.** Each selected 1254 × 1254 PNG shows a complete right-facing subject without scenery, lettering, ground or cast shadow. The magenta field varies a little from #FF00FF. Corner sampling removed the tint. The tightest clearances are above the Marshal (about 29 px), High Seraph (31 px) and Archangel (32 px). No tips were cut off.

**Play review.** I checked the native and 4× strips, portraits, mirrored poses and held falls, then staged the full group in Chrome on each plane. The blue shadows keep pale armour legible on wheat. A passing beam or overlapping damage numbers can briefly cover a wing or weapon. The 48 px cells leave room for the attack crescent. Two new motion options let both upper wings lift together and keep long equipment steady during steps. The animation still uses one source pose per creature.

**Integration.** The catalog check listed only the five pilots. Its exact roster now includes these 14 approvals. The project string scan ignores the untracked Wave 1 brief alongside prior briefs. No game data or source prompts were exempted. All creature changes are confined to art.

## Classic pilot

Three new images on 21 December 2026 Eastern time. I used the built-in image_gen tool for three separate text requests, in dex order, with no reference images and no retries. I reviewed the originals, the native and 4× action sheets and the live Chrome renders. Each accepted raw is an unedited 1254 × 1254 PNG with one right-facing subject. The magenta field varies slightly from the requested #FF00FF. Corner sampling removes the variation. No cropped limbs, ground, captions, scenery, cast shadows or extra figures. All three have hard-edged shading, serious proportions and distinct silhouettes.

|Dex|Raw and exact request|New attempts|Longest side before outline|Used / limit|Review|
|---:|---|---:|---:|---:|---|
|1|[Radiant Seraph](radiant-seraph.png) · [prompt](radiant-seraph.prompt.txt)|1|38 px|31 / 32|Tightest margin of the three, 44 px above the wing. The sword clears the helm. Reduced exposure brings out the gold feather steps. A small ink slit restores the visor.|
|3|[Azure Sphinx](azure-sphinx.png) · [prompt](azure-sphinx.prompt.txt)|1|35 px|32 / 32|A clear stripe of sky between the wings and headdress. The first fall needed a 56 px cell. A shallower fall and a one-pixel reduction keep the tail and paws inside 48 px. Cyan accents mark the eye and chest.|
|5|[Crypt Lich](crypt-lich.png) · [prompt](crypt-lich.prompt.txt)|0|37 px|32 / 32|Retained. The scythe hook and soul fire stand out over the bog. The dark hem remains subtle.|
|7|[Obsidian Dragon](obsidian-dragon.png) · [prompt](obsidian-dragon.prompt.txt)|0|36 px|32 / 32|Retained. The orange jaw and crimson wing contrast with basalt. Closely spaced legs move in pairs.|
|9|[Emerald Hydra](emerald-hydra.png) · [prompt](emerald-hydra.prompt.txt)|1|36 px|32 / 32|All three necks have open air between them. A tighter portrait isolates the middle head. At play size, amber dots and pale fangs help separate the jaws.|

See the [new showcase](../docs/art/m2-classic-showcase.png), [Sunlit Plains encounter](../docs/art/m2-classic-ingame.png) and [processing settings](../docs/ART-PIPELINE.md). The replaced originals and requests are preserved in [archive-gothic](archive-gothic/). The original generation history follows.

## Gothic pilot

Six separate text requests through the built-in image_gen tool on 21 December 2026. No reference images, command-line generation or external services. I inspected each return at full resolution. Every selected source is an unmodified 1254 × 1254 PNG with one complete right-facing figure on a magenta key. The designs use small eyes or covered faces, angular masses and hard lighting. No lettering, ground plane or cast shadows appeared. Only accepted images and their exact prompts are stored here. The previous five pairs remain in [archive-cute](archive-cute/).

|Dex|Accepted source and request|Attempts|Subject limit|Opaque colours used / limit|Review|
|---:|---|---:|---:|---:|---|
|1|[Cathedral Paladin](archive-gothic/cathedral-paladin.png) · [prompt](archive-gothic/cathedral-paladin.prompt.txt)|1|36 px|30 / 30|Plate, visor and halberd stand clear of the torn cloak. The raw framing is tight but intact. Keep a wider margin next time. The gauntlet meets the haft at native size.|
|3|[Moonlit Gargoyle](archive-gothic/moonlit-gargoyle.png) · [prompt](archive-gothic/moonlit-gargoyle.prompt.txt)|1|34 px|32 / 32|Arched wings and a cold cyan claw give the flyer a clear profile. The tome survives as a bright rune cluster at play scale. Its pages are easiest to see in the raw.|
|5|[Crypt Lich](crypt-lich.png) · [prompt](crypt-lich.prompt.txt)|2|37 px|32 / 32|The first request left eight dark hem pixels against the bottom edge. The only retry pulled the figure back and reserved a border on every side. The approved scythe, skull and robes fit. The fine crown points reduce to a few spikes.|
|7|[Obsidian Dragon](obsidian-dragon.png) · [prompt](obsidian-dragon.prompt.txt)|1|36 px|32 / 32|The broad red wing, long tail and hot jaw survive reduction. The low body uses a shallower fall. The paired legs move together during the stride.|
|9|[Rotwood Treant](archive-gothic/rotwood-treant.png) · [prompt](archive-gothic/rotwood-treant.prompt.txt)|1|35 px|27 / 28|The forked crown and hooked fists separate from the trunk. Amber and lime marks restore the eye and breast rune. Fine twigs and finger gaps close at 48 px.|

All five share a 48 px cell and (24, 45) foot anchor. Each has an individual bust crop and small native pixel adjustments in `art.options.details`. See the [processor recipe](../docs/ART-PIPELINE.md), [source and output hashes](../assets/provenance-bespoke.json), [showcase](../docs/art/m2-gothic-showcase.png) and [battle](../docs/art/m2-gothic-ingame.png).

## Archived first pilot

Generated separately with the built-in image_gen tool on December 21, 2026 Eastern time. Each file is the unedited 1254 × 1254 PNG from one original text request, with an opaque magenta background. No API, CLI, external art or reference images were used. All five faced right and had complete silhouettes, no text, no ground shadows and one subject. No image retries were needed. The original asset inventory is available at commit `2761f5e4`.

|Dex|Source and request|Attempts|Review and processing|
|---:|---|---:|---|
|1|[Aurellin](archive-cute/aurellin.png) · [prompt](archive-cute/aurellin.prompt.txt)|1|Bell and curled tail read clearly. A tighter portrait removes a sliver of tail. Maximum coverage retains the teal iris lost by median cut.|
|3|[Skelune](archive-cute/skelune.png) · [prompt](archive-cute/skelune.prompt.txt)|1|Narrow side margins, intact tail. Extra outline separates the ice edges from pale terrain. Use a right-biased crop for the eye.|
|5|[Vesperlit](archive-cute/vesperlit.png) · [prompt](archive-cute/vesperlit.prompt.txt)|1|Bright eyes and flame, open brass ring. Preserve the entire flame in the portrait. The hood is darkest against night terrain.|
|7|[Kivrax](archive-cute/kivrax.png) · [prompt](archive-cute/kivrax.prompt.txt)|1|Boots and three-prong crest separate well. Extra outline helps the crest. The tiny grin is clearer in the portrait.|
|9|[Mossprig](archive-cute/mossprig.png) · [prompt](archive-cute/mossprig.prompt.txt)|1|Leaves and acorn survived. Splitting the legs at a low-coverage column keeps a hoof together. The leg pairs still move as groups.|

Processed with Python 3.12.10 and Pillow 13.0.0. All five request 40 px, use 24 opaque colours and pad to 48 px with anchor (24, 45). The game retains small-body collision sizing. Inspect the [showcase](../docs/art/m2-pilot-showcase.png) and [live encounter](../docs/art/m2-pilot-ingame.png).
