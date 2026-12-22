"""Round-trip temporary art through the CLI and real Node contract."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw

TOOL = Path(__file__).with_name("process-sprite.py").resolve()
CONTRACT = TOOL.with_name("art-contract.mjs").as_uri()
CHECK = f"""import {{metadata}} from '{CONTRACT}'
import {{readFileSync}} from 'node:fs'
const c=JSON.parse(readFileSync('content/creatures.json'))[0]
metadata(c)"""


class Processor(unittest.TestCase):
    def setUp(self):
        scratch = TOOL.parent.parent/".tmp"
        scratch.mkdir(exist_ok=True)
        temp = tempfile.TemporaryDirectory(dir=scratch)
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.catalog = self.root/"content/creatures.json"
        self.catalog.parent.mkdir()
        self.catalog.write_text(json.dumps([
            dict(dex=17, slug="fixture", art=dict(source="placeholder", size="small"), hovering=False),
            dict(dex=18, slug="untouched", art=dict(source="placeholder", size="large"))
        ]), encoding="utf8")
        self.source = self.root/"art-raw/fixture.png"
        self.source.parent.mkdir()
        self.dest = self.root/"assets/creatures/17"

    def fixture(self, bg="#fc02fc"):
        img = Image.new("RGBA", (360, 300), bg)
        d = ImageDraw.Draw(img)
        d.rectangle((4, 15, 6, 18), "yellow")
        d.ellipse((35, 52, 320, 247), "#df4f9f", outline="#251f32", width=9)
        d.polygon([(80, 95), (170, 18), (150, 150)], "#e58f42")
        d.rectangle((240, 104, 264, 135), "#fff3ac")
        d.rectangle((251, 115, 264, 135), "black")
        d.rectangle((288, 148, 334, 175), "#cf7c21")
        d.rectangle((114, 220, 151, 268), "#251f32")
        img.save(self.source)

    def run_cli(self, *args, success=True):
        result = subprocess.run([sys.executable, "-B", str(TOOL), *args], cwd=self.root,
                                capture_output=True, text=True)
        self.assertEqual(result.returncode == 0, success, result.stderr)
        return result.stdout

    def validate(self, error=None):
        run = subprocess.run(["node", "--input-type=module", "-e", CHECK],
                             cwd=self.root, capture_output=True, text=True)
        if error:
            self.assertNotEqual(run.returncode, 0)
            self.assertIn(error, run.stderr)
        else:
            self.assertEqual(run.returncode, 0, run.stderr)

    def test_key_anchor_palette_and_repeatability(self):
        self.fixture()
        log = self.run_cli("--dex", "17", "--preview", "--outline", "--palette-size", "16")
        self.assertIn("opaque=", log)
        self.assertTrue((self.root/"artifacts/previews/fixture.png").is_file())
        cast = json.loads(self.catalog.read_text())
        self.assertEqual(cast[1]["art"]["source"], "placeholder")
        meta = cast[0]["art"]["sheets"]
        self.assertEqual([s["n"] for s in meta.values()], [4, 6, 6, 3, 5])
        self.assertEqual(len({(s["ax"], s["ay"]) for s in meta.values()}), 1)
        self.assertGreater(meta["Idle"]["w"], 32)
        palette = set()
        for name, spec in meta.items():
            with Image.open(self.dest/(name+".png")) as img:
                w = spec["w"]
                self.assertEqual(img.size, (w*spec["n"], w))
                self.assertEqual(spec["r"], 1)
                self.assertEqual(len(spec["d"]), spec["n"])
                frames = []
                for i in range(spec["n"]):
                    cell = img.crop((w*i, 0, w*(i+1), w))
                    l, t, r, b = cell.getbbox()
                    self.assertTrue(min(l, t, w-r, w-b) > 0)
                    self.assertGreater(cell.getchannel("A").histogram()[255], 28)
                    frames.append(cell.tobytes())
                self.assertGreater(len(set(frames)), 2)
                palette.update(c for _, c in img.getcolors())
        self.assertEqual({p[3] for p in palette}, {0, 255})
        self.assertLessEqual(len(palette)-1, 16)
        self.assertFalse(any(r > 220 and g < 60 and b > 220 for r, g, b, _ in palette))
        self.assertNotIn((255, 255, 0, 255), palette)
        self.validate()
        before = {p: p.read_bytes() for p in [*self.dest.glob("*.png"), self.catalog]}
        self.run_cli("--all-bespoke")
        self.assertEqual(before, {p: p.read_bytes() for p in before})

    def test_transparency_flip_crop_and_manual_key(self):
        self.fixture((0, 0, 0, 0))
        self.run_cli("--dex", "17", "--portrait-box", ".45", "0", "1", ".7")
        with Image.open(self.dest/"Idle.png") as img:
            original = img.tobytes()
        self.run_cli("--dex", "17", "--flip")
        with Image.open(self.dest/"Idle.png") as img:
            self.assertNotEqual(img.tobytes(), original)
        self.validate()
        self.fixture("#03fc01")
        self.run_cli("--dex", "17", "--frame", "48", "--key", "#00ff00", "--min-pixels", "40")
        self.validate()

    def test_dark_bands_rim_peak_and_flash(self):
        img = Image.new("RGB", (320, 320), "#ff00ff")
        draw = ImageDraw.Draw(img)
        for j, shade in enumerate(["#070813", "#1b1d2f", "#333647"]):
            draw.rectangle((40+j*80, 40, 119+j*80, 279), shade)
        draw.rectangle((150, 60, 169, 79), "#fffbe4")
        img.save(self.source)
        self.run_cli("--dex", "17", "--frame", "48", "--subject-size", "32")
        options = json.loads(self.catalog.read_text())[0]["art"]["options"]
        self.assertEqual(options["paletteSize"], 28)
        self.validate()
        ink = (8, 8, 16, 255)
        with Image.open(self.dest/"Idle.png") as sheet:
            cell = sheet.crop((0, 0, 48, 48))
            l, t, r, b = cell.getbbox()
            self.assertEqual(cell.getpixel((r-1, t+10)), ink)
            self.assertGreater(cell.getpixel((r-2, t+10))[1], 90)
            tones = [cell.getpixel((l+x, t+15))[1] for x in [5, 16, 28]]
            self.assertTrue(ink[1]+8 <= tones[0] < tones[1]-8 < tones[2]-16)
            self.assertGreater(max(rgb[1] for _, rgb in cell.getcolors()), 240)
        with Image.open(self.dest/"Hurt.png") as sheet:
            flash = dict((p, n) for n, p in sheet.crop((0, 0, 48, 48)).getcolors())
            self.assertGreater(flash[ink], 100)
            self.assertEqual(len(flash), 4)
        self.run_cli("--dex", "17", "--palette-size", "32")
        self.validate()
        self.run_cli("--dex", "17", "--palette-size", "33", success=False)
        self.run_cli("--dex", "17", "--subject-size", "0", success=False)

        cast = json.loads(self.catalog.read_text())
        marks = {"body": [[4, 4, ["#*"]]]}
        cast[0]["art"]["options"]["details"] = marks
        self.catalog.write_text(json.dumps(cast), encoding="utf8")
        self.run_cli("--all-bespoke")
        with Image.open(self.dest/"Idle.png") as sheet:
            self.assertEqual(sheet.getpixel((l+4, t+4)), ink)
            self.assertGreater(sheet.getpixel((l+5, t+4))[1], 230)
        self.run_cli("--dex", "17", "--subject-size", "12", success=True)
        marks["body"][0][0] = 35
        self.catalog.write_text(json.dumps(cast), encoding="utf8")
        self.run_cli("--all-bespoke", success=False)

    def test_articulation_and_light(self):
        self.fixture()
        self.run_cli("--dex", "17", "--subject-size", "32", "--exposure", "1.01")
        def frames():
            with Image.open(self.dest/"Idle.png") as sheet:
                self.assertEqual(sheet.height, 48)
                return [sheet.crop((x, 0, x+48, 48)) for x in range(0, sheet.width, 48)]
        standard = frames()
        for mode in ("feathers", "flight", "spread", "membrane", "swept", "necks"):
            self.run_cli("--dex", "17", "--motion", mode)
            current = frames()
            self.assertEqual(standard[0].tobytes(), current[0].tobytes())
            for index in (1, 3):
                self.assertNotEqual(standard[index].tobytes(), current[index].tobytes())
                if mode in ("spread", "membrane"):
                    for wing in [(0, 0, 16, 36), (32, 0, 48, 36)]:
                        self.assertNotEqual(standard[index].crop(wing).tobytes(), current[index].crop(wing).tobytes())
                feet = (0, 36, 48, 48)
                self.assertEqual(standard[index].crop(feet).tobytes(), current[index].crop(feet).tobytes())
            self.validate()
            before = {p: p.read_bytes() for p in [*self.dest.glob("*.png"), self.catalog]}
            self.run_cli("--all-bespoke")
            self.assertEqual(before, {p: p.read_bytes() for p in before})
        self.run_cli("--dex", "17", "--motion", "standard")
        self.assertEqual(standard[1].tobytes(), frames()[1].tobytes())
        self.run_cli("--dex", "17", "--exposure", "0", success=False)
        self.run_cli("--dex", "17", "--motion", "typo", success=False)

    def test_astral_motion(self):
        cast = json.loads(self.catalog.read_text())
        cast[0]["hovering"] = True
        self.catalog.write_text(json.dumps(cast), encoding="utf8")
        img = Image.new("RGB", (360, 280), "magenta")
        draw = ImageDraw.Draw(img)
        draw.rectangle((10, 10, 349, 269), "navy")
        draw.rectangle((160, 10, 189, 49), "yellow")
        draw.rectangle((230, 90, 349, 99), "white")
        img.save(self.source)
        for mode in ("converge", "orrery", "channel"):
            flare = [] if mode == "converge" else ["--flare", "24", "9"]
            self.run_cli("--dex", "17", "--motion", mode, "--subject-size", "34", *flare)
            self.validate()
            with Image.open(self.dest/"Idle.png") as idle, Image.open(self.dest/"Attack.png") as attack:
                def cell(sheet, i):
                    return sheet.crop((48*i, 0, 48*(i+1), 48))
                self.assertEqual(cell(idle, 0).tobytes(), cell(attack, 5).tobytes())
                if mode == "converge":
                    # Bright centres approach, touch across the middle, then separate.
                    def span(i):
                        frame = cell(attack, i)
                        y = 32 if i == 3 else 34
                        return [x for x in range(48) if frame.getpixel((x, y))[0] >= 200]
                    joined = span(3)
                    self.assertEqual(joined, list(range(min(joined), max(joined)+1)))
                    for i in (2, 4):
                        self.assertLess(min(span(i)), min(joined))
                        self.assertGreater(max(span(i)), max(joined))
                elif mode == "orrery":
                    # The upper marker swings to opposite sides of the pivot.
                    def marker(i):
                        frame = cell(idle, i)
                        return min(x for x in range(48) for y in range(20)
                                   if frame.getpixel((x, y))[0] >= 200)
                    self.assertLess(marker(3), marker(1))
                else:
                    for i in (0, 1):
                        frame = cell(attack, i)
                        self.assertTrue(any(frame.getpixel((34, y))[0] >= 200 for y in range(48)))
        self.run_cli("--dex", "17", "--motion", "converge", success=False)

    def test_neck_splits_keep_wide_heads_whole(self):
        img = Image.new("RGB", (320, 320), "magenta")
        draw = ImageDraw.Draw(img)
        draw.rectangle((10, 180, 309, 309), "green")
        for x, y in [(10, 70), (130, 10), (240, 100)]:
            draw.rectangle((x, y, x+69, 200), "gold")
        img.save(self.source)
        self.run_cli("--dex", "17", "--motion", "necks", "--subject-size", "30",
                     "--neck-splits", "10", "22", "9")
        self.validate()
        with Image.open(self.dest/"Idle.png") as sheet:
            def heads(frame):
                mask = sheet.crop((48*frame, 0, 48*(frame+1), 48)).getchannel("A")
                row = mask.crop((0, 24, 48, 25)).tobytes()
                return [(i, row.index(0, i)-i) for i in range(1, 48) if row[i] and not row[i-1]]
            rest, spread = heads(0), heads(3)
            self.assertEqual([w for x, w in rest], [9, 9, 9])
            self.assertEqual([w for x, w in spread], [9, 9, 9])
            self.assertLess(spread[0][0]-spread[1][0], rest[0][0]-rest[1][0])
        self.run_cli("--dex", "17", "--neck-splits", "22", "10", "9", success=False)

    def test_flare_follows_lunge_and_recovers(self):
        img = Image.new("RGB", (320, 320), "magenta")
        ImageDraw.Draw(img).rectangle((10, 10, 309, 309), "green")
        img.save(self.source)
        self.run_cli("--dex", "17", "--subject-size", "30", "--flare", "27", "10")
        self.validate()
        with Image.open(self.dest/"Attack.png") as sheet, Image.open(self.dest/"Idle.png") as idle:
            light = (255, 252, 227, 255)
            for beat, x, y in [(2, 38, 22), (3, 39, 21), (4, 38, 24)]:
                self.assertEqual(sheet.getpixel((beat*48+x, y)), light)
            self.assertEqual(sheet.getpixel((3*48+46, 21)), light)
            self.assertEqual(sheet.crop((5*48, 0, 6*48, 48)).tobytes(), idle.crop((0, 0, 48, 48)).tobytes())
        self.run_cli("--dex", "17", "--flare", "0", "0", success=False)
        self.run_cli("--dex", "17", "--motion", "roots", success=False)

    def test_bow_release_and_recovery(self):
        self.fixture()
        self.run_cli("--dex", "17", "--subject-size", "32", "--bow", "15", "12", "22", "3", "24", "27")
        self.validate()
        art = json.loads(self.catalog.read_text())[0]["art"]
        y = 45 - art["options"]["bodyHeight"] + 12
        with Image.open(self.dest/"Attack.png") as sheet, Image.open(self.dest/"Idle.png") as idle:
            self.assertEqual(sheet.size, (6*48, 48))
            self.assertEqual(sheet.getpixel((2*48+45, y)), (255, 252, 227, 255))
            self.assertEqual(sheet.getpixel((3*48+46, y)), (255, 252, 227, 255))
            self.assertEqual(sheet.getpixel((4*48+46, y))[3], 0)
            self.assertEqual(sheet.crop((5*48, 0, 6*48, 48)).tobytes(), idle.crop((0, 0, 48, 48)).tobytes())
            before = sheet.tobytes()
        self.run_cli("--all-bespoke")
        with Image.open(self.dest/"Attack.png") as sheet:
            self.assertEqual(sheet.tobytes(), before)
        self.run_cli("--dex", "17", "--bow", "15", "12", "22", "3", "8", "27", success=False)

    def test_membrane_lifts_both_tips_without_tearing(self):
        img = Image.new("RGB", (320, 320), "magenta")
        draw = ImageDraw.Draw(img)
        draw.rectangle((10, 10, 309, 229), "purple")
        draw.rectangle((130, 200, 189, 309), "gold")
        img.save(self.source)
        self.run_cli("--dex", "17", "--subject-size", "30", "--motion", "membrane")
        self.validate()
        with Image.open(self.dest/"Idle.png") as sheet:
            # Second frame lifts both tips with no horizontal lean.
            lifted = sheet.crop((48, 0, 96, 48)).getchannel("A")
            def column(x):
                ys = [y for y in range(48) if lifted.getpixel((x, y))]
                self.assertEqual(ys, list(range(min(ys), max(ys)+1)))
                return min(ys)
            for x in (10, 37):
                self.assertLess(column(x), column(24))
            for x in range(10, 38):
                column(x)

    def test_swept_wing_preserves_snout_and_tail(self):
        img = Image.new("RGB", (320, 320), "magenta")
        draw = ImageDraw.Draw(img)
        draw.rectangle((10, 10, 309, 309), "purple")
        draw.rectangle((10, 185, 309, 225), "gold")
        img.save(self.source)
        self.run_cli("--dex", "17", "--subject-size", "30")
        with Image.open(self.dest/"Idle.png") as sheet:
            still = sheet.crop((48, 0, 96, 48))
        self.run_cli("--dex", "17", "--motion", "swept")
        self.validate()
        with Image.open(self.dest/"Idle.png") as sheet:
            lifted = sheet.crop((48, 0, 96, 48))
            for region in [(30, 0, 48, 48), (0, 30, 48, 48)]:
                self.assertEqual(still.crop(region).tobytes(), lifted.crop(region).tobytes())
            self.assertLess(lifted.getbbox()[1], still.getbbox()[1])
            for x in range(10, 38):
                ys = [y for y in range(48) if lifted.getpixel((x, y))[3]]
                self.assertEqual(ys, list(range(min(ys), max(ys)+1)))

    def test_fin_stroke_keeps_opposite_staff_and_centre_intact(self):
        for side in ("left", "right"):
            img = Image.new("RGB", (320, 320), "magenta")
            draw = ImageDraw.Draw(img)
            draw.rectangle((10, 170, 309, 200), "blue")
            draw.rectangle((10, 150, 80, 269), "cyan")
            draw.rectangle((150, 10, 170, 309), "blue")
            draw.rectangle((290, 10, 309, 309), "gold")
            if side == "right":
                img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            img.save(self.source)
            self.run_cli("--dex", "17", "--subject-size", "30", "--motion", "fin-"+side)
            self.validate()
            with Image.open(self.dest/"Walk.png") as sheet:
                # Opposite lean beats with the same lift and zero horizontal shift.
                frames = [sheet.crop((i*48, 0, (i+1)*48, 48)) for i in (0, 3)]
                if side == "right":
                    frames = [f.transpose(Image.Transpose.FLIP_LEFT_RIGHT) for f in frames]
                for box in [(18, 39, 30, 48), (33, 39, 44, 48)]:
                    a, b = [f.crop(box) for f in frames]
                    self.assertTrue(a.getbbox())
                    self.assertEqual(a.tobytes(), b.tobytes())
                tips = [f.crop((5, 20, 16, 48)).getbbox() for f in frames]
                self.assertLess(tips[0][3], tips[1][3])

    def test_stride_leaves_staff_straight(self):
        img = Image.new("RGB", (320, 320), "magenta")
        draw = ImageDraw.Draw(img)
        draw.rectangle((10, 10, 160, 309), "blue")
        draw.rectangle((280, 10, 309, 309), "gold")
        draw.rectangle((150, 120, 280, 155), "white")
        img.save(self.source)
        self.run_cli("--dex", "17", "--subject-size", "30", "--stride-range", "0", "20")
        with Image.open(self.dest/"Walk.png") as sheet:
            # Second beat has a one-pixel forward lean at the top and none below centre.
            frame = sheet.crop((48, 0, 96, 48))
            for y in range(31, 43):
                self.assertEqual(frame.crop((32, y, 48, y+1)).getbbox(), (4, 0, 9, 1))
            # The horizontal outline along the bottom is one pixel narrower on each side.
            self.assertEqual(frame.crop((32, 43, 48, 44)).getbbox(), (5, 0, 8, 1))
        self.validate()
        self.run_cli("--dex", "17", "--stride-range", "20", "33", success=False)

    def test_diagonal_steps_and_scuttle(self):
        img = Image.new("RGB", (320, 320), "magenta")
        draw = ImageDraw.Draw(img)
        draw.rectangle((10, 10, 309, 189), "green")
        for x in (30, 110, 190, 270):
            draw.rectangle((x, 180, x+19, 309), "gold")
        img.save(self.source)
        for motion, planted in [("bound", [0, 3]), ("scuttle", [1, 3])]:
            self.run_cli("--dex", "17", "--subject-size", "30", "--motion", motion,
                         "--leg-splits", "8", "16", "24")
            self.validate()
            with Image.open(self.dest/"Walk.png") as sheet:
                for beat in (0, 3):
                    frame = sheet.crop((48*beat, 0, 48*beat+48, 48))
                    touching = [i for i in range(4) if frame.crop((8+i*8, 44, 16+i*8, 45)).getbbox()]
                    self.assertEqual(touching, [i for i in range(4) if (i in planted) == (beat == 0)])
            with Image.open(self.dest/"Attack.png") as sheet:
                lunge = sheet.crop((96, 0, 144, 48))
                self.assertEqual(lunge.getbbox()[3], 41 if motion == "bound" else 44)
        self.run_cli("--dex", "17", "--leg-splits", "8", "8", "24", success=False)
        self.run_cli("--dex", "17", "--stride-range", "9", "30", success=False)

        cast = json.loads(self.catalog.read_text())
        cast[0]["hovering"] = True
        self.catalog.write_text(json.dumps(cast), encoding="utf8")
        self.run_cli("--dex", "17", "--motion", "swept", "--leg-splits", "8", "16", "24")
        self.validate()
        with Image.open(self.dest/"Walk.png") as sheet:
            self.assertEqual(sheet.getbbox()[3], 42)
            for beat, expected in [(0, [0, 3]), (3, [1, 2])]:
                frame = sheet.crop((48*beat, 0, 48*beat+48, 48))
                self.assertEqual([i for i in range(4) if frame.crop((8+i*8, 41, 16+i*8, 42)).getbbox()], expected)

    def test_heavy_and_coiled_walks(self):
        img = Image.new("RGB", (320, 320), "magenta")
        ImageDraw.Draw(img).rectangle((10, 10, 309, 309), "green")
        img.save(self.source)
        for motion in ("heavy", "coil"):
            self.run_cli("--dex", "17", "--subject-size", "30", "--motion", motion)
            self.validate()
            with Image.open(self.dest/"Walk.png") as sheet:
                cells = [sheet.crop((48*i, 0, 48*i+48, 48)) for i in range(6)]
            self.assertEqual({c.getbbox()[3] for c in cells}, {45})
            if motion == "heavy":
                self.assertEqual([c.getbbox()[1] for c in cells], [15, 14, 13]*2)
            else:
                self.assertEqual(len({c.crop((0, 39, 48, 45)).tobytes() for c in cells}), 1)
                def left(i, y):
                    return cells[i].crop((0, y, 48, y+1)).getbbox()[0]
                self.assertLess(left(0, 14), left(3, 14))
                self.assertGreater(left(0, 25), left(3, 25))

    def test_branch_lifts_on_right_and_roots_grow(self):
        img = Image.new("RGB", (320, 320), "magenta")
        draw = ImageDraw.Draw(img)
        draw.rectangle((10, 10, 309, 140), "green")
        draw.rectangle((100, 100, 170, 309), "brown")
        img.save(self.source)
        self.run_cli("--dex", "17", "--subject-size", "30", "--motion", "bough")
        with Image.open(self.dest/"Idle.png") as sheet:
            frame = sheet.crop((48, 0, 96, 48))
            left, right = [frame.crop((x, 0, x+3, 48)).getbbox() for x in (10, 35)]
            self.assertLess(right[1], left[1])
        self.run_cli("--dex", "17", "--motion", "roots")
        self.validate()
        with Image.open(self.dest/"Attack.png") as sheet:
            for beat in (2, 3, 4):
                frame = sheet.crop((48*beat, 0, 48*beat+48, 48))
                self.assertTrue(frame.getpixel((37+3*(beat-2), 43))[3])
                self.assertFalse(frame.getpixel((38+3*(beat-2), 43))[3])

    def test_reject_blank_and_invalid_size(self):
        Image.new("RGB", (40, 40), "magenta").save(self.source)
        self.run_cli("--dex", "17", success=False)
        self.run_cli("--dex", "17", "--frame", "33", success=False)
        self.assertFalse(self.dest.exists())

    def test_reject_corrupt_output(self):
        self.fixture()
        self.run_cli("--dex", "17")
        path = self.dest/"Hurt.png"
        with Image.open(path) as source:
            sheet = source.copy()
        sheet.putpixel((0, 0), (1, 2, 3, 127))
        sheet.save(path)
        self.validate("partial alpha")
        sheet.paste((0, 0, 0, 0), (0, 0, sheet.height, sheet.height))
        sheet.save(path)
        self.validate("empty frame")
        sheet.crop((0, 0, sheet.width-1, sheet.height)).save(path)
        self.validate("dimensions")


if __name__ == "__main__":
    unittest.main(verbosity=2)
