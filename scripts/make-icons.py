#!/usr/bin/env python3
"""Draw the app icon, splash mark and favicon from the mark's outlines (lib/mark.ts).

Run from anywhere: python3 scripts/make-icons.py   (needs Pillow)
"""
import re
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BG, INK, ACCENT = (21, 19, 16), (246, 240, 226), (233, 145, 45)
SS = 4  # supersampling, for clean edges


def polygon(d):
    points, x, y = [], 0.0, 0.0
    for cmd, args in re.findall(r"([MHVLZ])([^MHVLZ]*)", d):
        n = [float(v) for v in args.split()]
        if cmd in "ML":
            x, y = n
        elif cmd == "H":
            x = n[0]
        elif cmd == "V":
            y = n[0]
        else:
            continue
        points.append((x, y))
    return points


source = (ROOT / "lib/mark.ts").read_text()
paths = dict(re.findall(r"(M_PATH|STAR_PATH) =\s*'([^']+)'", source))
shapes = [(polygon(paths["M_PATH"]), INK), (polygon(paths["STAR_PATH"]), ACCENT)]
xs = [p[0] for s, _ in shapes for p in s]
ys = [p[1] for s, _ in shapes for p in s]
box = (min(xs), min(ys), max(xs), max(ys))


def render(width, height, mark_width, background):
    big = Image.new("RGBA", (width * SS, height * SS), background + (255,) if background else (0, 0, 0, 0))
    draw = ImageDraw.Draw(big)
    k = mark_width / (box[2] - box[0]) * SS
    dx = (width * SS - (box[2] - box[0]) * k) / 2 - box[0] * k
    dy = (height * SS - (box[3] - box[1]) * k) / 2 - box[1] * k
    for shape, colour in shapes:
        draw.polygon([(x * k + dx, y * k + dy) for x, y in shape], fill=colour + (255,))
    return big.resize((width, height), Image.LANCZOS)


out = ROOT / "assets"
out.mkdir(exist_ok=True)
# App Store icon: opaque, square corners (iOS applies its own mask).
render(1024, 1024, 760, BG).convert("RGB").save(out / "icon.png")
render(1024, 672, 1000, None).save(out / "splash-icon.png")
render(96, 96, 76, BG).convert("RGB").save(out / "favicon.png")
print("wrote", ", ".join(sorted(p.name for p in out.iterdir())))
