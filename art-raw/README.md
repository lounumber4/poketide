# ManaTide raw art log

Each accepted image comes from Codex's built-in image_gen tool. A matching .prompt.txt stores the exact prompt. The raw image is the source for the deterministic local Pillow processor described in [the pipeline](../docs/ART-PIPELINE.md). These files are development sources. Only the reduced sheets and portraits ship in the offline game.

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
