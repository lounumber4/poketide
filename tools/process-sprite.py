"""Bake a keyed pose into the five ManaTide actions. Run from the repository root."""
import argparse
import json
import math
import os
import re
from collections import Counter
from pathlib import Path
from statistics import median

from PIL import Image, ImageChops, ImageColor, ImageDraw, ImageEnhance, ImageFilter, ImageOps

BOX = Image.Resampling.BOX
PIXEL = Image.Resampling.NEAREST
FINS = ("fin-left", "fin-right")
INK = (8, 8, 16, 255)
LIGHT = (255, 252, 227, 255)
# Reserve a spell colour and a dimmer inner edge per identity.
ENERGY = dict(W="#ffd479", U="#65efff", B="#bd85ff", R="#ff662d", G="#bbf851", C="#cad8ff")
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
        alpha = ImageChops.darker(alpha, dist.point(lambda v: 255 if v > 30 else 0))
        # Mixed key pixels occur only at the edge. Borrow the nearest interior
        # pigment there, leaving violet details in the body untouched.
        core = alpha.filter(ImageFilter.MinFilter(5))
        rim = ImageChops.subtract(alpha, core)
        data, solid = rgba.load(), core.load()
        for pos in re.finditer(b"\xff", rim.tobytes()):
            x, y = pos.start() % w, pos.start() // w
            col = data[x, y]
            if dist.getpixel((x, y)) > 115 or (col[2]-col[0] > 54 and col[2] > 150):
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


def downsample(src, limit, exposure=1.22, highlight=.7, *, boss=False, target=None):
    scale = limit / max(src.size)
    size = target or tuple(max(1, round(v * scale)) for v in src.size)
    # Premultiply so the transparent background never bleeds into a dark outline.
    img = src.convert("RGBa").resize(size, BOX if scale < 1 else PIXEL).convert("RGBA")
    a = img.getchannel("A").point(lambda v: 255 if v >= 128 else 0)
    if boss:
        # Resolve fine armour and feathers into coherent bands at 96px. Use the
        # box coverage above for the silhouette so ringing cannot grow a fringe.
        img = src.convert("RGBa").resize(size, Image.Resampling.LANCZOS).convert("RGBA")
        img = ImageEnhance.Contrast(img).enhance(1.20)
        img = ImageEnhance.Color(img).enhance(1.12)
        img = ImageEnhance.Brightness(img).enhance(exposure)
    elif scale < .33:
        # Preserve the hue of fine highlights. A 5x5 subgrid lets a bright
        # metal edge win a pixel without independently maximising RGB channels.
        detail = src.resize(tuple(5*v for v in size), BOX).load()
        for y in range(size[1]):
            for x in range(size[0]):
                if not a.getpixel((x, y)):
                    continue
                block = [detail[5*x+i, 5*y+j] for i in range(5) for j in range(5)]
                solid = sorted((p for p in block if p[3] > 220), key=value)
                if len(solid) < 5:
                    continue
                center = block[12] if block[12][3] > 220 else solid[len(solid)//2]
                high = solid[round(.82*(len(solid)-1))]
                # Retain hard shadow seams between adjoining bright plates.
                weight = .25 if value(center) < 40 and value(high) < 140 else highlight
                rgb = [round(v*(1-weight)+h*weight) for v, h in zip(center[:3], high[:3])]
                if value(rgb) > 60:
                    rgb = [min(255, round(v*exposure)) for v in rgb]
                img.putpixel((x, y), (*rgb, 255))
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
    img = img.crop(img.getbbox())
    # A very fine wingtip can disappear at the coverage cutoff.
    return img.resize(target, PIXEL) if target and img.size != target else img


def samples(img):
    return img.get_flattened_data() if hasattr(img, "get_flattened_data") else img.getdata()


def value(rgb):
    return (rgb[0]*3 + rgb[1]*6 + rgb[2]) // 10


def palette_for(images, size):
    # Keep ink exclusive to linework. Spread near-black cloth into distinct
    # bands, preserving hue. Protect small metallic highlights from averaging.
    pigments = [p[:3] for im in images for p in samples(im) if p[3]]
    shadows = []
    for low, high in [(0, 22), (22, 41), (41, 60)]:
        group = [p for p in pigments if low <= value(p) < high]
        if group:
            base = tuple(round(median(v)) for v in zip(*group))
            shadows.append(tuple(max(0, min(255, v+low+21-value(base))) for v in base))
    lit = [p for p in pigments if value(p) >= 60]
    colors = shadows
    if lit:
        peak = max(lit, key=value)
        colors.append(peak)
        budget = size - 4 - len(colors)
        if budget > 0:
            strip = Image.new("RGB", (len(lit), 1))
            strip.putdata(lit)
            reduced = strip.quantize(colors=budget, method=Image.Quantize.MAXCOVERAGE,
                                     kmeans=2, dither=Image.Dither.NONE)
            colors.extend(sorted(c for _, c in reduced.convert("RGB").getcolors(256)))
    return colors


def paint(img, colors, outline, rim):
    def match(p):
        if not p[3]:
            return (0, 0, 0, 0)
        rgb = p[:3]
        v = value(rgb)
        if v < 60:
            target = 21 if v < 22 else 43 if v < 41 else 62
            rgb = tuple(z+target-v for z in rgb)
        return (*min(colors, key=lambda q: sum((rgb[i]-q[i])**2 for i in range(3))), 255)
    result = Image.new("RGBA", img.size)
    result.putdata([match(p) for p in samples(img)])
    if outline:
        result = ImageOps.expand(result, 1)
        mask = result.getchannel("A")
        data = result.load()
        for y in range(1, result.height-1):
            for x in range(1, result.width-1):
                if not mask.getpixel((x, y)):
                    continue
                for u, v in ((x-1, y), (x+1, y), (x, y-1), (x, y+1)):
                    if not mask.getpixel((u, v)):
                        data[u, v] = INK
                        if (u > x or v < y) and value(data[x, y]) < 65:
                            data[x, y] = rim
    return result


def bust(src, box, highlight=.7):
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
    return downsample(crop, 36, 1.06, highlight)


def accents(img, marks, energy, rim, amber):
    """Native touch-ups measured from the outlined pose's top-left corner."""
    pigments = {"#": INK, "+": energy, "*": LIGHT, "-": rim, "!": amber}
    for x, y, rows in marks:
        for j, row in enumerate(rows):
            for i, mark in enumerate(row):
                if mark != ".":
                    if not (0 <= x+i < img.width and 0 <= y+j < img.height and img.getpixel((x+i, y+j))[3]):
                        raise ValueError("Detail outside silhouette. Review art.options.details.")
                    img.putpixel((x+i, y+j), pigments[mark])


def joint_offset(motion, beat, x, y, w, h, neck_splits=None):
    """Pixel steps relative to the wing, neck or fin root. Keep the feet fixed."""
    u, v = x/w, y/h
    if motion == "channel" and u < .34 and v >= .55:
        # The trailing hem moves below the casting arm.
        return 0, round(beat*(1-u/.34)*min(1, (v-.55)*4))
    if motion in FINS:
        # Lift the fluke as a unit, tapering to the tail root. A forward
        # fluke lies below the outstretched arm on the right.
        reach = (x if motion == "fin-left" else w-1-x)/w
        if reach < .34 and (motion == "fin-left" or v >= .42):
            return 0, round(beat*(1-reach/.34)*.8)
    if motion == "spread":
        # A forward-facing wing span. Keep the helm, lower wings and blade still.
        reach = min(x, w-1-x)/w
        if reach < .34 and v < .50:
            return 0, round(beat*(1-reach/.34)*min(1, (.50-v)*7))
    elif motion in ("feathers", "flight"):
        # Move columns together. Stop above the tail or sword arm.
        reach = .45 if motion == "feathers" else .60
        edge = .57 if motion == "feathers" else (.51 if u < .25 else .62)
        if u < reach and v < edge:
            return 0, round(beat*(1-u/reach)*min(1, (edge-v)*5))
    elif motion == "necks" and v < .55:
        # The centre head leads. The side heads counterbalance its motion.
        if neck_splits:
            # Wider jaws need their own dividing lines through open air.
            # Swing out from rest so the rear jaw never closes on the throat.
            rear, front, top = neck_splits
            travel = max(0, min(1, (top + .13 - v)*9))
            if x < rear:
                return -round(max(beat, 0)*travel*.65), 0
            if x >= front and v >= top:
                # Reach forward on the opposite beat. Pulling back as the
                # centre advances would consume both pixels of a narrow gap.
                return round(max(-beat, 0)*min(1, (.55-v)*7)*.45), 0
            return round(max(beat, 0)*travel*.45), 0
        centre = u >= .36 and (v < .26 or u < .61)
        travel = max(0, min(1, (.53-v)*5))
        return round((beat if centre else -beat)*travel*.45), 0
    return 0, 0


def footfall(src, splits, step, scuttle, stride_range):
    """Lift and reach from the knees, alternating diagonal pairs or rows of legs."""
    w, h = src.size
    out = ImageOps.expand(src, (2, 0))
    # A leaping beast can carry its front hooves well above its hind feet.
    # Locate the lowest pixel of each group before moving any of them.
    legs = []
    start, stop = stride_range or (0, w)
    for i, (left, right) in enumerate(zip([start, *splits], [*splits, stop])):
        box = src.crop((left, 0, right, h)).getbbox()
        if not box:
            continue
        bottom = box[3]
        knee = max(round(.53*h), bottom - round(h * (.36 if scuttle else .24)))
        direction = (1 if i % 2 else -1) if scuttle else (1, -1, -1, 1)[i]
        if bottom > knee:
            legs.append((left, right, knee, bottom, step * direction))
            out.paste((0, 0, 0, 0), (left+2, knee, right+2, bottom))
    for left, right, knee, bottom, swing in legs:
        # Shorten the lifted leg by sampling back into the original. Taper
        # the horizontal reach so it stays attached at the top of the shin.
        for y in range(knee, bottom):
            reach = (y-knee) / max(1, bottom-1-knee)
            sy = y + round(reach * max(0, -swing))
            if sy >= bottom:
                continue
            dx = round(reach * swing * (.55 if scuttle else .8))
            for x in range(left, right):
                color = src.getpixel((x, sy))
                if color[3]:
                    out.putpixel((x+2+dx, y), color)
    return out


def pose(base, *, shift=0, lift=0, stretch=0, lean=0, stride=0, tilt=0, height=1,
         motion=None, beat=0, stride_range=None, neck_splits=None,
         leg_splits=None, flash=0, erode=0, energy=LIGHT, flare=None, phase=0, density=1):
    """Work in foot-relative coordinates before choosing a common cell."""
    src = base
    if motion == "channel":
        # Dip in the air instead of squeezing a one-pixel beam out of the pose.
        lift += max(-2, stretch)
        stretch = 0
    if motion == "orrery" and beat and not flare:
        # Rock the rings about their axle, then level the meridian to fire.
        # Keep the original pivot even when a finial sweeps past the bounds.
        src = src.rotate(4*beat, resample=PIXEL, expand=True)
        lift -= (src.height-base.height)//2
    if tilt:
        src = src.rotate(tilt, resample=PIXEL, expand=True)
        src = src.crop(src.getbbox())
    w, h = src.width, max(2, round(src.height*height) + stretch)
    src = src.resize((w, h), PIXEL)
    if stride and leg_splits:
        src = footfall(src, leg_splits, stride, motion == "scuttle", stride_range)
        w = src.width
        stride = 0
    pixels = {}
    emitter = None
    if flare:
        col, row = flare
        source_row = round(row*h/base.height)
    left, right = stride_range or (0, w)
    split = w//2
    if stride:
        # Prefer a gap between feet. A geometric split can cut through a hoof.
        mask = src.getchannel("A")
        def support(x):
            return sum(mask.getpixel((x, y)) > 0 for y in range(int(h*.78), h)), abs(x-w/2)
        split = min(range(w//3, 2*w//3+1), key=support)
    membrane = motion in ("membrane", "swept", "bough") and beat
    for y in range(min(0, beat) if membrane else 0, h):
        offset = shift + round(lean * (h-1-y)/(h-1))
        if motion == "coil":
            # Bend the neck opposite the head. Taper to zero at the resting coil.
            t = min(1, y / (.78*h))
            offset += round(.64 * beat * math.cos(2*math.pi*t) * (1-t))
        for x in range(w):
            sy = y
            if membrane:
                # Sample back from each destination row. Forward offsets leave
                # slits where a raised, continuous wing meets the still torso.
                if motion == "bough":
                    span = max(0, (x/w-.55)/.45)
                    taper = min(1, max(0, (.74-y/h)*5))
                elif motion == "swept":
                    # A high wing trailing left. Leave the snout and tail still.
                    span = max(0, 1 - x/(.60*w))
                    taper = min(1, max(0, (.52-y/h)*5))
                else:
                    span = max(0, 1 - min(x, w-1-x)/(.34*w))
                    taper = min(1, max(0, (.65-y/h)*4))
                sy -= round(beat*span*taper)
                if not 0 <= sy < h:
                    continue
            color = src.getpixel((x, sy))
            if color[3] == 0:
                continue
            if erode and color != INK and (x*37 + y*71 + x*y*17) % 101 < erode * (1.25 - .7*y/h):
                continue
            u, v = x - w//2 + offset, y - h - lift
            if motion and beat and not membrane:
                dx, dy = joint_offset(motion, beat, x, y, w, h, neck_splits)
                u += dx
                v += dy
            # Separate the two lower weight-bearing groups at the centreline.
            # Only move the feet. A staff can extend below the ankle.
            if stride and left <= x < right and y >= h*.78:
                step = stride if x >= split else -stride
                u += round(step*(y/h-.78)*5)
                if step < 0 and y >= h*.88:
                    v -= 1
            if color != INK and (flash == 2 or flash == 1 and value(color) > (214 if motion else 170)):
                color = LIGHT if value(color) > 90 else energy
            pixels[u, v] = color
            if flare and x == col and sy == source_row:
                emitter = u, v
    if flare:
        if emitter is None:
            raise ValueError("--flare must stay on the caster through all three attack beats")
        flare_cast(pixels, *emitter, phase, energy, density)
    if erode:
        # Follow the shrinking top edge with a few rising sparks. Keep the
        # bottom contiguous so the final held frame has visible weight.
        for j in range(erode):
            x = (j*13+erode) % w - w//2
            top = min((v for u, v in pixels if u == x), default=-2)
            y = top-1-(j*7+erode) % 9
            pixels[x, y] = energy if j % 4 else LIGHT
    if not pixels:
        raise ValueError("Empty animation frame")
    return pixels


def slash(pixels, phase, energy, extent, height, density=1):
    # A crescent grows past the leading edge then falls away under the weapon.
    start, end = [(-1.5, -.18), (-1.24, .95), (.22, 1.35)][phase]
    radius = min(21*density, extent+4*density)
    for i in range(48*density+1):
        t = i/(48*density)
        angle = start + (end-start)*t
        width = round((3 if phase == 1 else 2)*math.sin(math.pi*t))
        for j in range(width+1):
            x = round(1+(radius-j)*math.cos(angle))
            y = round(-height*.55+min(height*.45, radius-j)*math.sin(angle))
            if y < 0:
                pixels[x, y] = LIGHT if j == 1 and phase == 1 else energy
    return pixels


def bow_release(base, bow, phase, energy):
    """Snap two exposed string segments back to the stave as the shaft leaves."""
    nock, row, tip, upper, lower, grip = bow
    if not (2 <= nock < tip < grip < base.width-2 and 0 <= upper < row < lower < base.height):
        raise ValueError("--bow needs nock, tip and grip columns in order and the shaft between the tips")
    out = base.copy()
    draw = ImageDraw.Draw(out)
    # Leave the hand, arm and both ends of the stave in place.
    for end in (upper, lower):
        for y in range(min(row, end)+1, max(row, end)):
            if row <= y <= row+3:
                continue
            x = round(nock+(tip-nock)*(y-row)/(end-row))
            if any(not base.getpixel((z, y))[3] for z in (x-2, x+2)):
                draw.line((x-1, y, x+1, y), fill=(0, 0, 0, 0))
    draw.rectangle((grip+2, row-1, out.width-1, row+1), fill=(0, 0, 0, 0))
    draw.line((nock, row, grip-2, row), fill=INK)
    draw.line((grip-1, row, grip+1, row), fill=base.getpixel((grip, row+1)))
    pull = (tip-2, tip+1, tip)[phase]
    draw.line([(tip, upper), (pull, row), (tip, lower)], fill=LIGHT if phase == 0 else energy)
    return out


def flare_cast(pixels, x, y, phase, energy, density=1):
    """A four-point flash at a staff tip, crystal or other spell source."""
    radius = (3, 5, 2)[phase]*density
    for step in range(radius+1):
        color = LIGHT if step < radius-1 else energy
        for dx, dy in [(0, -1), (0, 1), (-1, 0), (1, 0)]:
            # Leave space for the leading ray inside the usual attack margin.
            if x+step*dx <= 22*density:
                pixels[x+step*dx, y+step*dy] = color
    if phase == 1:
        for dx in (-1, 1):
            for dy in (-1, 1):
                pixels[x+dx, y+dy] = energy
        for u in range(x, 22*density+1):
            pixels[u, y] = LIGHT


def closing_hands(base, phase, energy):
    """Bring two cupped stars together in front of a fixed wing span."""
    w, h = base.size
    # Each palm occupies the outer third below its pauldron. Cut across
    # the cuffs, retaining the keystone and shoulders behind the hands.
    width, top = round(.32*w), round(.56*h)
    reach = round(w*(.10, .23, .15)[phase])
    out = base.copy()
    palms = []
    for left, direction in [(0, 1), (w-width, -1)]:
        box = (left, top, left+width, h)
        hand = base.crop(box)
        out.paste((0, 0, 0, 0), box)
        for x in range(width):
            # Angle each exposed upper arm down towards its elbow.
            inward = x if direction == 1 else width-1-x
            edge = min(h-1, top-1+round(.45*inward))
            pigment = base.getpixel((left+x, top-1))
            if pigment[3]:
                for y in range(top, edge):
                    out.putpixel((left+x, y), pigment)
                out.putpixel((left+x, edge), INK)
            cuff = min(hand.height-1, round(abs(x-(width-1)/2)*.45))
            for y in range(cuff):
                hand.putpixel((x, y), (0, 0, 0, 0))
            if hand.getpixel((x, cuff))[3]:
                hand.putpixel((x, cuff), INK)
        # Foreshorten each palm at contact, keeping both stars visible.
        if phase == 1:
            hand = hand.resize((round(.75*width), hand.height), PIXEL)
        cx = width//2+reach if direction == 1 else w-1-width//2-reach
        rise = int(phase == 1)
        out.paste(hand, (cx-hand.width//2, top-rise), hand)
        palms.append((cx, round(.74*h)-rise))
    radius = (2, (palms[1][0]-palms[0][0])//2, 2)[phase]
    for cx, cy in palms:
        for i in range(-radius, radius+1):
            color = energy if abs(i) == radius else LIGHT
            out.putpixel((cx+i, cy), color)
            if abs(i) <= 3:
                out.putpixel((cx, cy+i), color)
    return out


def animate(base, hovering, energy, motion=None, stride_range=None, neck_splits=None, bow=None,
            leg_splits=None, flare=None, density=1, hurt=None):
    if stride_range and not 0 <= stride_range[0] < stride_range[1] <= base.width:
        raise ValueError("--stride-range needs start and stop columns within the outlined pose")
    if leg_splits is not None:
        left, right = stride_range or (0, base.width)
        if len(leg_splits) != 3 or not left < leg_splits[0] < leg_splits[1] < leg_splits[2] < right:
            raise ValueError("--leg-splits needs three ordered columns between groups of feet")
    if motion == "scuttle" and not leg_splits:
        raise ValueError("--motion scuttle needs --leg-splits")
    if motion == "converge" and (flare or bow or base.width < 24 or base.height < 20):
        raise ValueError("--motion converge needs a pose at least 24 by 20 without a flare or bow")
    if flare:
        col, row = flare
        if bow or motion == "roots" or not (0 <= col < base.width and 0 <= row < base.height and base.getpixel((col, row))[3]):
            raise ValueError("--flare needs a point on the pose and cannot combine with a bow or roots")
    if neck_splits:
        a, b, y = neck_splits
        if motion != "necks" or not (0 < a < b < base.width and 0 < y < base.height*.5):
            raise ValueError("--neck-splits needs two ordered columns and a top row for the leading head")
        neck_splits = a, b, y/base.height
    air = 3*density if hovering else 0
    # A hovering horse still cycles its hooves above the shadow.
    stride = (not hovering or leg_splits is not None) and motion not in FINS
    heavy = motion == "heavy"
    leap = motion == "bound"
    fall = .32 if leg_splits or motion in ("flight", "swept") or base.width > 1.15*base.height else 1
    if density == 2 and motion in ("membrane", "spread", "flight", "swept"):
        # Keep broad wings within the fixed cell throughout the collapse.
        fall = .20
    if leap:
        fall = -.32

    def walk(bob, dx, lean, step, beat):
        if motion == "coil":
            # Keep the base planted while the head sweeps from side to side.
            return pose(base, lift=air, motion=motion, beat=beat)
        return pose(base, lift=air if heavy else air+bob*(2 if leap else 1),
                    shift=dx, lean=lean, stride=step if stride else 0, leg_splits=leg_splits,
                    stretch=bob-2 if heavy else (-1 if not bob else 0),
                    motion=motion, beat=beat, stride_range=stride_range, neck_splits=neck_splits)

    # Shift, lift, height change, lean, flash and joint beat.
    attack = [(-1, 0, -2, -1, 0, -2), (-2, 0, -3, -2, 0, -3),
              (2, 1, 0, 2, 0, 2), (3, 1, 1, 1, 1, 3),
              (2, 0, -1, 1, 0, 2), (0, 0, 0, 0, 0, 0)]
    actions = {
        "Idle": [pose(base, lift=air+bob, stretch=stretch, lean=lean, motion=motion, beat=beat, neck_splits=neck_splits)
                 for bob, stretch, lean, beat in [(0, 0, 0, 0), (0, 1, 0, -2), (1, 1, 1, 0), (0, 0, 1, 2)]],
        "Walk": [walk(*phase) for phase in [(0, 0, 2, 2, -3), (1, 1, 1, 1, -2), (2, 1, -1, 0, 1),
                                            (0, 0, -2, -2, 3), (1, -1, -1, -1, 2), (2, 0, 1, 0, -1)]],
        # A deeper crouch drops the single row of silk between the front feet.
        "Attack": [pose(base, lift=air+dy*(4 if leap else 1), shift=min(dx, 2) if neck_splits else dx,
                        stretch=max(-2, dh) if motion == "scuttle" else dh, lean=lean, flash=lit,
                        energy=energy, motion=motion, beat=beat, neck_splits=neck_splits,
                        flare=flare if 2 <= i <= 4 else None, phase=i-2, density=density)
                   for i, (dx, dy, dh, lean, lit, beat) in enumerate(attack)],
        "Hurt": [pose(base, lift=air+1, shift=-2, lean=-2, flash=2, energy=hurt or energy),
                 pose(base, lift=air, shift=-2, lean=-2, stretch=-2), pose(base, lift=air, lean=-1)],
        "Faint": [pose(base, lift=dy, tilt=round(tilt*fall), height=scale, erode=fade, energy=energy)
                  for dy, tilt, scale, fade in [(air, 0, .93, 0), (air//2, 12, .72, 0), (0, 41, .61, 0),
                                                (0, 67, .52, 7), (0, 79, .48, 15)]],
    }
    for phase in range(3):
        if bow:
            # The projectile travels past the grip and out of the cell.
            released = bow_release(base, bow, phase, energy)
            recoil = -1 if phase == 1 else 0
            pixels = pose(released, shift=recoil, lean=recoil, lift=air)
            y = bow[1]-base.height-air
            if phase < 2:
                end = 21+phase
                start = (bow[2]-2, bow[5]+2)[phase] - base.width//2
                for x in range(start, end):
                    pixels[x, y] = LIGHT
                for dy in range(-2, 3):
                    pixels[end-abs(dy)-1, y+dy] = energy
                pixels[end, y] = LIGHT
            actions["Attack"][phase+2] = pixels
        elif motion == "converge":
            hands = closing_hands(base, phase, energy)
            actions["Attack"][phase+2] = pose(hands, lift=air+(1, 2, 1)[phase], flash=int(phase == 1),
                                               motion=motion, energy=energy)
        elif motion == "roots":
            # Three luminous shoots spring from the staff foot in succession.
            pixels = actions["Attack"][phase+2]
            root = min(15, base.width//2 - 3)
            for x in range(root-3, root+phase*3+1):
                pixels[x, -2] = energy
            for i in range(phase+1):
                x = root + i*3
                top = -(5, 10, 7)[i] - phase*3
                for y in range(top, -1):
                    pixels[x-(y-top)//5, y] = energy
                for dx in (-1, 1):
                    pixels[x+dx, top+1] = energy
                    pixels[x+dx, top+4] = energy
                pixels[x, top] = LIGHT
        elif not flare:
            slash(actions["Attack"][phase+2], phase, energy, base.width//2, base.height, density)
    return actions


def bake(actions, frame, boss_box=None):
    points = [xy for frames in actions.values() for pixels in frames for xy in pixels]
    extent = max(max(abs(x), abs(x+1)) for x, y in points)
    above = max(-y for x, y in points)
    size = max(frame, math.ceil(max(2*extent+2, above+4)/8)*8)
    ax, ay = size//2, size-3
    offset = 0
    if boss_box:
        # Keep the half-cell bias of an odd-width 48px pose as well as its feet.
        size, ax, ay = 96, 48, 90
        offset = boss_box[0]+boss_box[2]-ax
    sheets, meta = {}, {}
    for name, frames in actions.items():
        sheet = Image.new("RGBA", (size*len(frames), size))
        for i, pixels in enumerate(frames):
            for (x, y), color in pixels.items():
                x += offset
                if not (0 < ax+x < size-1 and 0 < ay+y < size-1):
                    raise ValueError(f"{name} frame {i} outside {size}px cell at {ax+x},{ay+y}")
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
    dest = Path(os.environ.get("MANATIDE_PREVIEWS", "artifacts/previews"))
    dest.mkdir(exist_ok=True, parents=True)
    out.save(dest/(slug+".png"))


def process(c, args, boss_box=None):
    previous = c["art"]
    options = dict(frame=48, paletteSize=28, minPixels=64, key=None, flip=False,
                   outline=True, portraitBox=None, subjectSize=None)
    options.update(previous.get("options", {}))
    options.pop("bodyHeight", None)
    details = options.pop("details", {})
    for key, setting in vars(args).items():
        if setting is not None and (key in options or key in ("motion", "exposure", "strideRange", "neckSplits", "bow", "legSplits", "flare")):
            options[key] = setting
    frame = options["frame"]
    motion = options.get("motion")
    if motion == "standard":
        motion = None
    exposure = options.get("exposure", 1.22)
    if not .75 <= exposure <= 1.5:
        raise ValueError("--exposure must be between 0.75 and 1.5")
    if not 24 <= frame <= 128 or frame % 8:
        raise ValueError("--frame must be a multiple of 8 from 24 to 128")
    if not 8 <= options["paletteSize"] <= 32 or options["minPixels"] < 1:
        raise ValueError("--palette-size must be 8..32 and --min-pixels positive")
    if options["key"] and not re.fullmatch("#[a-fA-F0-9]{6}", options["key"]):
        raise ValueError("Use a six-digit --key such as #FF00FF")
    source = args.input or Path("art-raw")/(c["slug"]+".png")
    with Image.open(source) as raw:
        src = cutout(raw, options["key"], options["minPixels"])
    if options["flip"]:
        src = ImageOps.mirror(src)
    limit = frame-8 if options["subjectSize"] is None else options["subjectSize"]
    if not 12 <= limit <= frame:
        raise ValueError("--subject-size needs 12..frame")
    highlight = .45 if "exposure" in options else .7
    target = None
    if boss_box:
        # Only the bounds come from the ordinary form. Sample all colour and
        # detail from the new raw pose, leaving room for one pixel of ink.
        l, t, r, b = boss_box
        target = (2*(r-l)-2, 2*(b-t)-2)
    body = downsample(src, limit, exposure, highlight, boss=bool(boss_box), target=target)
    energy = (*ImageColor.getrgb(ENERGY[previous.get("palette", "C")]), 255)
    rim = (*(round(v*.59+35) for v in energy[:3]), 255)
    full = "signature" in c or boss_box is not None
    head = (downsample(src, 90, exposure, highlight, boss=bool(boss_box)) if full
            else bust(src, options["portraitBox"], highlight))
    colors = palette_for([body, head], options["paletteSize"])
    if options.get("coolShadows"):
        # Keep gold highlights intact against the wheat. Split the deepest
        # values into three distinct indigo bands above the shared outline.
        ramp = [(14, 21, 42), (26, 42, 73), (41, 61, 94)]
        colors = [ramp[sum(value(p) >= v for v in (32, 52))] if value(p) < 64 else p
                  for p in colors]
    if options.get("pearlRim"):
        # Separate indigo occlusion, blue half-light and pearl edges. Leave
        # warm metal, skin and secondary guild colours out of the highlight ramp.
        ramp = [(16, 23, 52), (23, 45, 87), (33, 71, 112)]
        def shoal(rgb):
            v = value(rgb)
            if v < 65:
                return ramp[int(v >= 32) + int(v >= 52)]
            r, g, b = rgb
            if v >= 140 and b >= r and g > r:
                return min(255, r+13), min(255, g+14), min(255, b+18)
            return rgb
        colors = [shoal(p) for p in colors]
        rim = (109, 218, 235, 255)
    if options.get("boneRim"):
        # Lift the violet folds out of dark water. Keep warm guild accents
        # and set apart ivory, green fire and the continuous outer ink.
        def fen(rgb):
            r, g, b = rgb
            if g > max(r, b)*1.14:
                return min(255, r+14), min(255, round(g*1.16)), b
            if value(rgb) < 72:
                return (max(r, 34)+10, max(g, 19)+6, max(b, 53)+17)
            if min(rgb) > 125 and max(rgb)-min(rgb) < 88:
                return min(255, r+18), min(255, g+16), min(255, b+8)
            return rgb
        colors = [fen(p) for p in colors]
        rim = (208, 164, 255, 255)
        energy = (200, 255, 108, 255)
    if options.get("basaltRim"):
        # Cool iron and shadow against lava. Preserve the secondary guild
        # colours and keep the hot channel distinct from the icy Hurt beat.
        def basalt(rgb):
            r, g, b = rgb
            v = value(rgb)
            if v < 58 or (v < 104 and max(rgb)-min(rgb) < 35):
                return (max(19, round(v*.8)), max(25, v), max(47, v+36))
            if r > 175 and g < r*.72 and b < g:
                return (min(255, r+11), min(166, g+5), b)
            return rgb
        colors = [basalt(p) for p in colors]
        rim = (132, 182, 232, 255)
        energy = (255, 113, 36, 255)
    if options.get("groveRim"):
        # Cool half-light separates overlapping legs and the interior of a
        # rack from sunlit bark. Retain the guild accents and deepest ink.
        def grove(rgb):
            r, g, b = rgb
            v = value(rgb)
            if v < 60:
                return max(12, round(v*.62)), v+8, v+14
            if r > g*1.08 and g > b*.9:
                return min(255, r+21), min(255, g+10), b
            if g > max(r, b) and v < 156:
                return r, min(255, g+14), min(255, b+32)
            return rgb
        colors = [grove(p) for p in colors]
        rim = (118, 239, 193, 255)
    base, face = [paint(img, colors, options["outline"], rim) for img in [body, head]]
    if options.get("groveRim"):
        # Preserve a dark contour around open gaps. Pick out the inside
        # of far strides, hanging sleeves and the forks of pale antlers.
        ink = base.load()
        for y in range(1, base.height-1):
            for x in range(1, base.width-1):
                p = ink[x, y]
                if not p[3] or p == INK or value(p) < 64:
                    continue
                if ink[x-1, y] == INK and ink[x+1, y] != INK:
                    if y > base.height*.64 and value(p) < 130:
                        ink[x, y] = rim
                    elif y < base.height*.32 and value(p) > 166 and p[0] > p[2]:
                        ink[x, y] = LIGHT
        if options.get("bow"):
            nock, row, tip, upper, lower, grip = options["bow"]
            for end in (upper, lower):
                for y in range(min(row, end)+1, max(row, end)):
                    x = round(nock+(tip-nock)*(y-row)/(end-row))
                    if abs(y-row) > 2 and ink[x, y][3]:
                        ink[x, y] = LIGHT
    if details:
        options["details"] = details
        amber = min(colors, key=lambda p: abs(255-p[0])+abs(164-p[1])+p[2])
        accents(base, details.get("body", []), energy, rim, (*amber, 255))
        accents(face, details.get("portrait", []), energy, rim, (*amber, 255))
    side = 96 if full else 40
    portrait = Image.new("RGBA", (side, side))
    portrait.paste(face, ((side-face.width)//2, (side-face.height)//2))
    if not full:
        ImageDraw.Draw(portrait).rectangle((0, 0, 39, 39), outline=INK)
    actions = animate(base, c["hovering"], energy, motion, options.get("strideRange"),
                      options.get("neckSplits"), options.get("bow"), options.get("legSplits"), options.get("flare"),
                      density=2 if boss_box else 1, hurt=rim if options.get("basaltRim") else None)
    sheets, meta = bake(actions, frame, boss_box)
    if boss_box:
        bounds = sheets["Idle"].crop((0, 0, 96, 96)).getbbox()
        # New hunters specify the body box before the three-pixel hover.
        lift = 6 if c.get("miniBoss") and c["hovering"] else 0
        if bounds != tuple(2*v-(lift if i%2 else 0) for i,v in enumerate(boss_box)):
            raise ValueError(f"{c['slug']} has incorrect idle bounds {bounds}")
    options["bodyHeight"] = base.height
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


def bosses(cast, args):
    # A hunter has no 48px counterpart. Its recipe supplies the equivalent
    # silhouette bounds. Use the same sampling, density and anchor as bosses.
    hunters = json.loads(Path("content/foes.json").read_text(encoding="utf8"))
    for hunter in hunters:
        dex = hunter["dex"]
        if not hunter.get("miniBoss") or args.dex not in (None, dex):
            continue
        variant = dict(hunter, dex=f"elite-{dex}",
                       art=dict(hunter["art"], palette=hunter["colors"][0]))
        process(variant, args, hunter["art"]["box"])
        if args.dex is not None:
            return
    recipes = json.loads(Path("art-raw/boss-recipes.json").read_text(encoding="utf8"))
    roster = json.loads(Path("content/bosses.json").read_text(encoding="utf8"))
    if set(recipes) != {str(b["dex"]) for b in roster}:
        raise ValueError("Boss recipes must cover the boss roster exactly")
    if args.dex is not None and not any(b["dex"] == args.dex for b in roster):
        raise ValueError("Unknown boss dex")
    for b in roster:
        dex = b["dex"]
        if args.dex is not None and dex != args.dex:
            continue
        creature = next(c for c in cast if c["dex"] == dex)
        with Image.open(Path("assets/creatures")/str(dex)/"Idle.png") as idle:
            box = idle.crop((0, 0, 48, 48)).getbbox()
        key = f"boss-{dex}"
        slug = key+"-"+b["name"].lower().replace(" ", "-")
        options = dict(frame=96, paletteSize=32, exposure=1.10)
        options.update(recipes[str(dex)])
        variant = dict(dex=key, slug=slug, hovering=creature["hovering"],
                       art=dict(palette=b["color"], options=options))
        process(variant, args, box)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, nargs="?", help="defaults to art-raw/<slug>.png")
    group = parser.add_mutually_exclusive_group(required=True)
    catalog = parser.add_mutually_exclusive_group()
    catalog.add_argument("--champions", action="store_true", help="use the starting champion catalog")
    catalog.add_argument("--foes", action="store_true", help="render regular enemy-only creatures")
    catalog.add_argument("--bosses", action="store_true", help="render boss variants without modifying base art")
    group.add_argument("--dex", type=int)
    group.add_argument("--all-bespoke", action="store_true")
    parser.add_argument("--key", help="override auto key, e.g. #FF00FF")
    parser.add_argument("--frame", type=int)
    parser.add_argument("--subject-size", dest="subjectSize", type=int)
    parser.add_argument("--motion", choices=["feathers", "flight", "spread", "membrane", "swept", "necks", *FINS,
                                            "standard", "bound", "scuttle", "bough", "roots", "heavy", "coil",
                                            "orrery", "channel", "converge"])
    parser.add_argument("--leg-splits", dest="legSplits", nargs=3, type=int, metavar="COLUMN")
    parser.add_argument("--flare", nargs=2, type=int, metavar=("COLUMN", "ROW"))
    parser.add_argument("--exposure", type=float)
    parser.add_argument("--stride-range", dest="strideRange", nargs=2, type=int, metavar=("START", "STOP"))
    parser.add_argument("--neck-splits", dest="neckSplits", nargs=3, type=int, metavar=("REAR", "FRONT", "TOP"))
    parser.add_argument("--bow", nargs=6, type=int, metavar=("NOCK", "ROW", "TIP", "UPPER", "LOWER", "GRIP"))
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
    path = Path("content")/("champions.json" if args.champions else "foes.json" if args.foes else "creatures.json")
    cast = json.loads(path.read_text(encoding="utf8"))
    if args.bosses:
        return bosses(cast, args)
    selected = [c for c in cast if not c.get("miniBoss") and
                (c["art"]["source"] == "bespoke" if args.all_bespoke else c["dex"] == args.dex)]
    if not selected and args.dex is not None:
        parser.error("Unknown dex")
    for creature in selected:
        process(creature, args)
    if selected:
        path.write_text(json.dumps(cast, indent=2, ensure_ascii=False)+"\n", encoding="utf8", newline="\n")


if __name__ == "__main__":
    main()
