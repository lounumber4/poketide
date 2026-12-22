# ManaTide raw art log

Each accepted image comes from Codex's built-in image_gen tool. A matching .prompt.txt stores the exact prompt. The raw image is the source for the deterministic local Pillow processor described in [the pipeline](../docs/ART-PIPELINE.md). These files are development sources. Only the reduced sheets and portraits ship in the offline game.

## Five-starter pilot

Generated separately with the built-in image_gen tool on December 21, 2026 Eastern time. Each file is the unedited 1254 × 1254 PNG from one original text request, with an opaque magenta background. No API, CLI, external art or reference images were used. All five faced right and had complete silhouettes, no text, no ground shadows and one subject. No image retries were needed. Source, prompt and output SHA-256 values are in [the asset inventory](../assets/provenance-bespoke.json).

|Dex|Source and request|Attempts|Review and processing|
|---:|---|---:|---|
|1|[Aurellin](aurellin.png) · [prompt](aurellin.prompt.txt)|1|Bell and curled tail read clearly. A tighter portrait removes a sliver of tail. Maximum coverage retains the teal iris lost by median cut.|
|3|[Skelune](skelune.png) · [prompt](skelune.prompt.txt)|1|Narrow side margins, intact tail. Extra outline separates the ice edges from pale terrain. Use a right-biased crop for the eye.|
|5|[Vesperlit](vesperlit.png) · [prompt](vesperlit.prompt.txt)|1|Bright eyes and flame, open brass ring. Preserve the entire flame in the portrait. The hood is darkest against night terrain.|
|7|[Kivrax](kivrax.png) · [prompt](kivrax.prompt.txt)|1|Boots and three-prong crest separate well. Extra outline helps the crest. The tiny grin is clearer in the portrait.|
|9|[Mossprig](mossprig.png) · [prompt](mossprig.prompt.txt)|1|Leaves and acorn survived. Splitting the legs at a low-coverage column keeps a hoof together. The leg pairs still move as groups.|

Processed with Python 3.12.10 and Pillow 13.0.0. All five request 40 px, use 24 opaque colours and pad to 48 px with anchor (24, 45). The game retains small-body collision sizing. Inspect the [showcase](../docs/art/m2-pilot-showcase.png) and [live encounter](../docs/art/m2-pilot-ingame.png).
