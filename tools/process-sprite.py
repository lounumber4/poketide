"""Bake a keyed pose into the five ManaTide actions. Run from the repository root."""
import argparse
import json
import math
import re
from collections import Counter
from pathlib import Path
from statistics import median

from PIL import Image, ImageChops, ImageColor, ImageDraw, ImageFilter, ImageOps

BOX = Image.Resampling.BOX
PIXEL = Image.Resampling.NEAREST
INK = (20, 17, 39, 255)
LIGHT = (255, 252, 227, 255)
ICE = (192, 213, 251, 255)
TIMES = {
    "Idle": [13, 8, 12, 9],
    "Walk": [5, 5, 6, 5, 5, 6],
    "Attack": [5, 4, 3, 3, 4, 5],
    "Hurt": [4, 4, 4],
    "Faint": [5, 5, 6, 6, 9],
}


def components(mask, minimum):
    """Eight-connected components, joining overlapping runs in consecutive rows."""
    parent, runs, above = [], [], []

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    raw = mask.tobytes()
    for y in range(mask.height):
        row, start = [], y * mask.width
        j = 0
        for m in re.finditer(b"\xff+", raw[start:start + mask.width]):
            left, right = m.span()
            index = len(parent)
            parent.append(index)
            while j < len(above) and above[j][1] < left:
                j += 1
            for k in range(j, len(above)):
                a, _, other = above[k]
                if a > right:
                    break
                parent[root(index)] = root(other)
            row.append((left, right, index))
            runs.append((left, right, y))
        above = row
    areas = Counter()
    for i, (l, r, _) in enumerate(runs):
        areas[root(i)] += r - l
    if not areas or max(areas.values()) < minimum:
        raise ValueError("No subject above --min-pixels. Check the key or alpha.")
    threshold = max(minimum, max(areas.values()) // 500)
    keep = {i for i, area in areas.most_common(8) if area >= threshold}
    result = Image.new("L", mask.size)
    draw = ImageDraw.Draw(result)
    for i, (l, r, y) in enumerate(runs):
        if root(i) in keep:
            draw.line((l, y, r - 1, y), fill=255)
    return result


def cutout(raw, key, minimum):
    rgba = raw.convert("RGBA")
    w, h = rgba.size
    patch = max(1, min(w, h) // 32)
    corners = [rgba.crop((x, y, x + patch, y + patch)).resize((1, 1), BOX).getpixel((0, 0))
               for x in (0, w - patch) for y in (0, h - patch)]
    background = tuple(round(median(channel)) for channel in zip(*corners))
    alpha = rgba.getchannel("A").point(lambda a: 255 if a >= 128 else 0)
    if key or background[3] >= 128:
        rgb = ImageColor.getrgb(key) if key else background[:3]
        # Weight green most, then red, then blue. Reject compressed near-key noise.
        diff = ImageChops.difference(rgba.convert("RGB"), Image.new("RGB", rgba.size, rgb))
        dist = diff.convert("L", (.30, .48, .22, 0))
        alpha = ImageChops.darker(alpha, dist.point(lambda v: 255 if v > 54 else 0))
        # Mixed key pixels occur only at the edge. Borrow the nearest interior
        # pigment there, leaving violet details in the body untouched.
        core = alpha.filter(ImageFilter.MinFilter(5))
        rim = ImageChops.subtract(alpha, core)
        data, solid = rgba.load(), core.load()
        for pos in re.finditer(b"\xff", rim.tobytes()):
            x, y = pos.start() % w, pos.start() // w
            col = data[x, y]
            if dist.getpixel((x, y)) > 115:
                continue
            for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2), (2, 2), (-2, -2), (2, -2), (-2, 2)):
                u, v = x + dx, y + dy
                if 0 <= u < w and 0 <= v < h and solid[u, v]:
                    data[x, y] = data[u, v]
                    break
            else:
                if max(col[:3]) - min(col[:3]) > 100:
                    alpha.putpixel((x, y), 0)
    alpha = components(alpha, minimum)
    rgba.putalpha(alpha)
    return rgba.crop(alpha.getbbox())


def downsample(src, limit):
    scale = limit / max(src.size)
    size = tuple(max(1, round(v * scale)) for v in src.size)
    # Premultiply so the transparent background never bleeds into a dark outline.
    img = src.convert("RGBa").resize(size, BOX if scale < 1 else PIXEL).convert("RGBA")
    a = img.getchannel("A").point(lambda v: 255 if v >= 128 else 0)
    if scale < .33:
        # Preserve a bright eye or a thin dark seam at the centre of an area
        # sample. Keep the full-box coverage mask for the outer silhouette.
        detail = src.resize(tuple(3*v for v in size), BOX).resize(size, PIXEL)
        img = Image.composite(Image.blend(img, detail, .65), img, detail.getchannel("A"))
    # Trim isolated steps and fill single-pixel holes without blunting diagonal tips.
    padded = ImageOps.expand(a, 1)
    for y in range(a.height):
        for x in range(a.width):
            n = sum(padded.getpixel((x + i, y + j)) > 0 for i in range(3) for j in range(3))
            if n <= 1:
                a.putpixel((x, y), 0)
            elif n == 8 and not a.getpixel((x, y)):
                img.putpixel((x, y), img.getpixel((x, y + 1)))
                a.putpixel((x, y), 255)
    img.putalpha(components(a, 2))
    return img.crop(img.getbbox())


def samples(img):
    return img.get_flattened_data() if hasattr(img, "get_flattened_data") else img.getdata()


def palette_for(images, size):
    pigments = [p[:3] for im in images for p in samples(im) if p[3]]
    strip = Image.new("RGB", (len(pigments), 1))
    strip.putdata(pigments)
    # Reserve ink and two flash tones in the same budget as the body and bust.
    # Max coverage retains tiny, highly saturated accents that median cut loses.
    reduced = strip.quantize(colors=size - 3, method=Image.Quantize.MAXCOVERAGE, kmeans=2,
                             dither=Image.Dither.NONE)
    colors = [c for _, c in reduced.convert("RGB").getcolors(256)]
    colors.sort()
    return colors


def paint(img, colors, outline):
    def match(p):
        if not p[3]:
            return (0, 0, 0, 0)
        return (*min(colors, key=lambda q: sum((p[i] - q[i])**2 for i in range(3))), 255)
    result = Image.new("RGBA", img.size)
    result.putdata([match(p) for p in samples(img)])
    if outline:
        result = ImageOps.expand(result, 1)
        mask = result.getchannel("A")
        for y in range(result.height):
            for x in range(result.width):
                if mask.getpixel((x, y)):
                    continue
                for u, v in ((x-1, y), (x+1, y), (x, y-1), (x, y+1)):
                    if 0 <= u < result.width and 0 <= v < result.height and mask.getpixel((u, v)):
                        if sum(result.getpixel((u, v))[:3]) > 155:
                            result.putpixel((x, y), INK)
                        break
    return result


def bust(src, box):
    if box:
        l, t, r, b = box
        if not (0 <= l < r <= 1 and 0 <= t < b <= 1):
            raise ValueError("--portrait-box needs fractional left top right bottom within 0..1")
        crop = src.crop((round(src.width*l), round(src.height*t), round(src.width*r), round(src.height*b)))
    else:
        top = src.crop((0, 0, src.width, math.ceil(.55*src.height)))
        x, _, right, _ = top.getbbox()
        center = (x + right) // 2
        radius = min(src.width, math.ceil(src.height*.68)) // 2
        crop = src.crop((max(0, center-radius), 0, min(src.width, center+radius), top.height))
    return downsample(crop, 36)


def pose(base, *, shift=0, lift=0, stretch=0, lean=0, stride=0, tilt=0, height=1,
         flash=0, erode=0, smear=False):
    """Work in foot-relative coordinates before choosing a common cell."""
    src = base
    if tilt:
        src = src.rotate(tilt, resample=PIXEL, expand=True)
        src = src.crop(src.getbbox())
    w, h = src.width, max(2, round(src.height*height) + stretch)
    src = src.resize((w, h), PIXEL)
    pixels = {}
    split = w//2
    if stride:
        # Prefer a gap between feet. A geometric split can cut through a hoof.
        mask = src.getchannel("A")
        def support(x):
            return sum(mask.getpixel((x, y)) > 0 for y in range(int(h*.78), h)), abs(x-w/2)
        split = min(range(w//3, 2*w//3+1), key=support)
    for y in range(h):
        offset = shift + round(lean * (h-1-y)/(h-1))
        for x in range(w):
            color = src.getpixel((x, y))
            if color[3] == 0:
                continue
            if erode and (x*37 + y*71 + x*y*17) % 101 < erode * (1.25 - .7*y/h):
                continue
            u, v = x - w//2 + offset, y - h - lift
            # Separate the two lower weight-bearing groups at the centreline.
            if stride and y >= h*.78:
                step = stride if x >= split else -stride
                u += round(step*(y/h-.78)*5)
                if step < 0 and y >= h*.88:
                    v -= 1
            if flash and (flash == 2 or sum(color[:3]) > 470):
                color = LIGHT if sum(color[:3]) > 210 else ICE
            pixels[u, v] = color
    if smear:
        for y in (-h//3, -h//2, -2*h//3):
            xs = [x for x, v in pixels if v == y]
            if xs:
                for i in range(1, 5):
                    pixels[min(xs)-i, y] = ICE if i < 3 else LIGHT
    if not pixels:
        raise ValueError("Empty animation frame")
    return pixels


def animate(base, hovering):
    air = 3 if hovering else 0
    return {
        "Idle": [pose(base, lift=air+bob, stretch=stretch, lean=lean)
                 for bob, stretch, lean in [(0, 0, 0), (0, 1, 0), (1, 1, 1), (0, 0, 1)]],
        "Walk": [pose(base, lift=air+bob, shift=dx, lean=lean, stride=0 if hovering else step,
                      stretch=-1 if not bob else 0)
                 for bob, dx, lean, step in [(0, 0, 2, 2), (1, 1, 1, 1), (2, 1, -1, 0),
                                             (0, 0, -2, -2), (1, -1, -1, -1), (2, 0, 1, 0)]],
        "Attack": [pose(base, lift=air+dy, shift=dx, stretch=dh, lean=lean, flash=lit, smear=lit == 1)
                   for dx, dy, dh, lean, lit in [(-1, 0, -2, -1, 0), (-2, 0, -3, -2, 0),
                                                 (3, 1, 0, 2, 0), (4, 1, 1, 2, 1),
                                                 (2, 0, -1, 1, 0), (0, 0, 0, 0, 0)]],
        "Hurt": [pose(base, lift=air+1, shift=-2, lean=-2, flash=2),
                 pose(base, lift=air, shift=-2, lean=-2, stretch=-2), pose(base, lift=air, lean=-1)],
        "Faint": [pose(base, lift=dy, tilt=tilt, height=scale, erode=fade)
                  for dy, tilt, scale, fade in [(air, 0, .93, 0), (air//2, 18, .84, 0), (0, 43, .65, 0),
                                                (0, 69, .52, 7), (0, 75, .5, 21)]],
    }


def bake(actions, frame):
    points = [xy for frames in actions.values() for pixels in frames for xy in pixels]
    extent = max(max(abs(x), abs(x+1)) for x, y in points)
    above = max(-y for x, y in points)
    size = max(frame, math.ceil(max(2*extent+2, above+4)/8)*8)
    ax, ay = size//2, size-3
    sheets, meta = {}, {}
    for name, frames in actions.items():
        sheet = Image.new("RGBA", (size*len(frames), size))
        for i, pixels in enumerate(frames):
            for (x, y), color in pixels.items():
                assert 0 < ax+x < size-1 and 0 < ay+y < size-1
                sheet.putpixel((i*size + ax+x, ay+y), color)
        sheets[name] = sheet
        meta[name] = dict(w=size, h=size, n=len(frames), r=1, d=TIMES[name], ax=ax, ay=ay)
    return sheets, meta


def contact(slug, sheets, portrait, meta):
    cell = meta["Idle"]["w"]
    zoom = cell*4
    header = max(182, 45+5*(cell+1))
    out = Image.new("RGB", (zoom*6+110, zoom*5+header+10), "#11162d")
    draw = ImageDraw.Draw(out)
    draw.text((16, 12), slug.upper()+"   /   NATIVE", fill="#ffeac4")
    out.paste(portrait.resize((160, 160), PIXEL), (out.width-176, 12), portrait.resize((160, 160), PIXEL))
    for j, (name, sheet) in enumerate(sheets.items()):
        top = header+j*zoom
        draw.text((10, top+zoom//2), name, fill="#ffeac4")
        out.paste(sheet, (12, 34+j*(cell+1)), sheet)
        for i in range(meta[name]["n"]):
            x0 = 95+i*zoom
            for y in range(0, zoom, 16):
                for x in range(0, zoom, 16):
                    color = "#ccd1dd" if (x//16+y//16)%2 else "#535972"
                    draw.rectangle((x0+x, top+y, x0+x+15, top+y+15), fill=color)
            draw.rectangle((x0, top, x0+zoom-1, top+zoom-1), outline="#101528", width=2)
        enlarged = sheet.resize((sheet.width*4, zoom), PIXEL)
        out.paste(enlarged, (95, top), enlarged)
    dest = Path("artifacts/previews")
    dest.mkdir(exist_ok=True, parents=True)
    out.save(dest/(slug+".png"))


def process(c, args):
    previous = c["art"]
    frame = 48 if previous["size"] == "large" else 32
    options = dict(frame=frame, paletteSize=24, minPixels=64, key=None, flip=False,
                   outline=False, portraitBox=None)
    options.update(previous.get("options", {}))
    for key in options:
        value = getattr(args, key)
        if value is not None:
            options[key] = value
    frame = options["frame"]
    if not 24 <= frame <= 128 or frame % 8:
        raise ValueError("--frame must be a multiple of 8 from 24 to 128")
    if not 8 <= options["paletteSize"] <= 64 or options["minPixels"] < 1:
        raise ValueError("--palette-size must be 8..64 and --min-pixels positive")
    if options["key"] and not re.fullmatch("#[a-fA-F0-9]{6}", options["key"]):
        raise ValueError("Use a six-digit --key such as #FF00FF")
    source = args.input or Path("art-raw")/(c["slug"]+".png")
    with Image.open(source) as raw:
        src = cutout(raw, options["key"], options["minPixels"])
    if options["flip"]:
        src = ImageOps.mirror(src)
    body = downsample(src, frame-8)
    head = bust(src, options["portraitBox"])
    colors = palette_for([body, head], options["paletteSize"])
    base, face = [paint(img, colors, options["outline"]) for img in [body, head]]
    portrait = Image.new("RGBA", (40, 40))
    portrait.paste(face, ((40-face.width)//2, (40-face.height)//2))
    ImageDraw.Draw(portrait).rectangle((0, 0, 39, 39), outline=INK)
    sheets, meta = bake(animate(base, c["hovering"]), frame)
    dest = Path("assets/creatures")/str(c["dex"])
    dest.mkdir(parents=True, exist_ok=True)
    used = set()
    for name, sheet in {**sheets, "portrait": portrait}.items():
        sheet.save(dest/(name+".png"), compress_level=9)
        used.update(p for _, p in sheet.getcolors(256) if p[3])
        if args.preview:
            size = sheet.height
            cells = [sheet.crop((x, 0, x+size, size)) for x in range(0, sheet.width, size)]
            counts = [cell.getchannel("A").histogram()[255] for cell in cells]
            print(f"  {name:9} opaque={counts} bbox={[cell.getbbox() for cell in cells]}")
    idle = meta["Idle"]
    print(f"{c['slug']} | {idle['w']}px | anchor ({idle['ax']},{idle['ay']}) | palette {len(used)}/{options['paletteSize']}")
    if args.preview:
        contact(c["slug"], sheets, portrait, meta)
    c["art"] = {**previous, "source": "bespoke", "options": options, "sheets": meta}
    c["art"].pop("fl", None)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, nargs="?", help="defaults to art-raw/<slug>.png")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--dex", type=int)
    group.add_argument("--all-bespoke", action="store_true")
    parser.add_argument("--key", help="override auto key, e.g. #FF00FF")
    parser.add_argument("--frame", type=int)
    parser.add_argument("--palette-size", dest="paletteSize", type=int)
    parser.add_argument("--min-pixels", dest="minPixels", type=int)
    parser.add_argument("--portrait-box", dest="portraitBox", nargs=4, type=float,
                        metavar=("LEFT", "TOP", "RIGHT", "BOTTOM"))
    for flag in ["flip", "outline"]:
        parser.add_argument("--"+flag, action=argparse.BooleanOptionalAction)
    parser.add_argument("--preview", action="store_true")
    args = parser.parse_args()
    if args.all_bespoke and args.input:
        parser.error("Batch mode reads one art-raw file per creature.")
    path = Path("content/creatures.json")
    cast = json.loads(path.read_text(encoding="utf8"))
    selected = [c for c in cast if (c["art"]["source"] == "bespoke" if args.all_bespoke else c["dex"] == args.dex)]
    if not selected and args.dex is not None:
        parser.error("Unknown dex")
    for creature in selected:
        process(creature, args)
    if selected:
        path.write_text(json.dumps(cast, indent=2, ensure_ascii=False)+"\n", encoding="utf8", newline="\n")


if __name__ == "__main__":
    main()
