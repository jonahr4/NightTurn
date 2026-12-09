#!/usr/bin/env python3
"""Draw the NightTurn app icon, splash mark and favicon, plus the icon variants.

Run from anywhere: python3 scripts/make-icons.py   (needs Pillow)

Every shape is built from straight lines and circular arcs (as cubic Beziers), so the same
geometry can be written out as SVG. Writes:
  assets/icon.png         1024 x 1024, opaque, square corners (iOS applies its own mask)
  assets/splash-icon.png  the mark alone on transparent, for the splash screen
  assets/favicon.png      96 x 96
  appstore/icon/<variant>.png and .svg   each variant, so the choice can be revisited
  appstore/icon/sheet.png                all variants side by side, at large and home-screen sizes

The shipped icon is CHOSEN below. To switch, change CHOSEN and run again.
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BG, RAISED, INK, DIM, ACCENT = "#151310", "#2A2621", "#F6F0E2", "#ADA392", "#E9912D"
SS = 4  # supersampling, for clean edges
CHOSEN = "moon-over-book"


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


# ---- geometry: a path is a list of segments ('M', p) ('L', p) ('C', c1, c2, p) ('Z',)

def arc(cx, cy, r, a0, a1):
    """Cubic segments for a circular arc from angle a0 to a1 (radians, y down), no initial move."""
    segs, n = [], max(1, math.ceil(abs(a1 - a0) / (math.pi / 2)))
    step = (a1 - a0) / n
    k = 4 / 3 * math.tan(step / 4)
    for i in range(n):
        t0, t1 = a0 + i * step, a0 + (i + 1) * step
        p0 = (cx + r * math.cos(t0), cy + r * math.sin(t0))
        p1 = (cx + r * math.cos(t1), cy + r * math.sin(t1))
        c1 = (p0[0] - k * r * math.sin(t0), p0[1] + k * r * math.cos(t0))
        c2 = (p1[0] + k * r * math.sin(t1), p1[1] - k * r * math.cos(t1))
        segs.append(("C", c1, c2, p1))
    return segs


def circle(cx, cy, r):
    return [("M", (cx + r, cy))] + arc(cx, cy, r, 0, 2 * math.pi) + [("Z",)]


def crescent(cx, cy, r, ox, oy, r2):
    """The part of circle (cx, cy, r) not covered by circle (cx+ox, cy+oy, r2)."""
    d = math.hypot(ox, oy)
    base = math.atan2(oy, ox)
    # intersection angles on the outer circle and the inner circle
    a = math.acos((r * r + d * d - r2 * r2) / (2 * r * d))
    b = math.acos((r2 * r2 + d * d - r * r) / (2 * r2 * d))
    s0, s1 = base + a, base - a + 2 * math.pi  # outer: the long way round, away from the bite
    start = (cx + r * math.cos(s0), cy + r * math.sin(s0))
    path = [("M", start)] + arc(cx, cy, r, s0, s1)
    # back along the inner circle, the short way, from the second point to the first
    ix, iy = cx + ox, cy + oy
    t0 = base + math.pi + b
    t1 = base + math.pi - b
    # inner arc runs from angle t0 to t1 on the inner circle (the side facing the outer centre)
    path += arc(ix, iy, r2, t0 - 2 * math.pi if t0 > t1 + math.pi else t0, t1)
    return path + [("Z",)]


def page(spine_x, top_y, bottom_y, outer_x, sag, lift):
    """One open page: inner edge at the spine, outer edge vertical, top and bottom edges curved.
    sag: how far the top edge dips toward the spine; lift: how far the outer corners rise."""
    s = 1 if outer_x > spine_x else -1
    w = abs(outer_x - spine_x)
    top_outer = (outer_x, top_y - lift)
    bot_outer = (outer_x, bottom_y - lift)
    return [
        ("M", (spine_x, top_y + sag)),
        ("C", (spine_x + s * w * 0.35, top_y - lift * 0.2), (spine_x + s * w * 0.7, top_y - lift), top_outer),
        ("L", bot_outer),
        ("C", (spine_x + s * w * 0.7, bottom_y - lift), (spine_x + s * w * 0.35, bottom_y - lift * 0.2), (spine_x, bottom_y + sag)),
        ("Z",),
    ]


def rounded_rect(x0, y0, x1, y1, r):
    return ([("M", (x0 + r, y0)), ("L", (x1 - r, y0))] + arc(x1 - r, y0 + r, r, -math.pi / 2, 0)
            + [("L", (x1, y1 - r))] + arc(x1 - r, y1 - r, r, 0, math.pi / 2)
            + [("L", (x0 + r, y1))] + arc(x0 + r, y1 - r, r, math.pi / 2, math.pi)
            + [("L", (x0, y0 + r))] + arc(x0 + r, y0 + r, r, math.pi, 1.5 * math.pi) + [("Z",)])


def poly(*pts):
    return [("M", pts[0])] + [("L", p) for p in pts[1:]] + [("Z",)]


def move(path, dx, dy):
    out = []
    for seg in path:
        out.append((seg[0],) + tuple((x + dx, y + dy) for x, y in seg[1:]))
    return out


# ---- the variants. Each is a list of (path, colour); later shapes paint over earlier ones.

def open_book(cx, top, bottom, half, gap, sag, lift, colour):
    return [(page(cx - gap / 2, top, bottom, cx - half, sag, lift), colour),
            (page(cx + gap / 2, top, bottom, cx + half, sag, lift), colour)]


def moon_over_book():
    # An open book, and above it an orange crescent moon. Reading, at night.
    shapes = [(crescent(512, 312, 142, 66, -50, 124), ACCENT)]
    shapes += open_book(512, 560, 762, 304, 28, 24, 38, INK)
    return [(move(p, 0, -18), c) for p, c in shapes]


def moonrise():
    # Book and light: a full orange moon, or a lamp, rising behind the open pages.
    shapes = [(circle(512, 452, 196), ACCENT)]
    # a dark rim a little larger than the pages, so they lift off the moon
    shapes += [(page(512, 506, 794, 512 - 342, 30, 44), BG), (page(512, 506, 794, 512 + 342, 30, 44), BG)]
    shapes += open_book(512, 534, 772, 312, 26, 26, 40, INK)
    return [(move(p, 0, -20), c) for p, c in shapes]


def night_cover():
    # A book seen face on: cream cover, an ink crescent cut into it, an orange ribbon bookmark.
    shapes = [(rounded_rect(292, 186, 732, 812, 44), INK), (poly((340, 186), (356, 186), (356, 812), (340, 812)), DIM)]
    shapes += [(crescent(556, 438, 118, 54, -40, 102), BG)]
    shapes += [(poly((612, 760), (676, 760), (676, 900), (644, 868), (612, 900)), ACCENT)]
    return [(move(p, 0, -44), c) for p, c in shapes]


VARIANTS = {
    "moon-over-book": ("Moon over the book", "An open book with an orange crescent above it. The most literal: reading, at night.", moon_over_book),
    "moonrise": ("Moonrise", "Book and light: a full orange moon, or a reading lamp, rising behind the open pages.", moonrise),
    "night-cover": ("Night cover", "A book face on with a crescent cut into the cover and an orange ribbon bookmark.", night_cover),
}


# ---- rendering

def flatten(path, steps=24):
    """Polygons (one per subpath) from a path."""
    polys, cur, pos = [], [], (0, 0)
    for seg in path:
        if seg[0] == "M":
            if cur:
                polys.append(cur)
            cur, pos = [seg[1]], seg[1]
        elif seg[0] == "L":
            cur.append(seg[1])
            pos = seg[1]
        elif seg[0] == "C":
            (x0, y0), (x1, y1), (x2, y2), (x3, y3) = pos, seg[1], seg[2], seg[3]
            for i in range(1, steps + 1):
                t = i / steps
                u = 1 - t
                cur.append((u**3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t**3 * x3,
                            u**3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t**3 * y3))
            pos = seg[3]
    if cur:
        polys.append(cur)
    return polys


def bounds(shapes):
    pts = [p for path, _ in shapes for poly_ in flatten(path) for p in poly_]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def render(shapes, width, height, background, scale=1.0, centre=False):
    big = Image.new("RGBA", (width * SS, height * SS), rgb(background) + (255,) if background else (0, 0, 0, 0))
    draw = ImageDraw.Draw(big)
    k = width / 1024 * scale * SS
    dx = dy = 0.0
    if centre:
        x0, y0, x1, y1 = bounds([(p, c) for p, c in shapes if c != BG or background])
        dx = width * SS / 2 - (x0 + x1) / 2 * k
        dy = height * SS / 2 - (y0 + y1) / 2 * k
    for path, colour in shapes:
        fill = rgb(colour) + (255,) if (colour != BG or background) else (0, 0, 0, 0)
        for pl in flatten(path):
            draw.polygon([(x * k + dx, y * k + dy) for x, y in pl], fill=fill)
    return big.resize((width, height), Image.LANCZOS)


def svg(shapes):
    def d(path):
        out = []
        for seg in path:
            if seg[0] == "Z":
                out.append("Z")
            else:
                out.append(seg[0] + " ".join(f"{x:.1f} {y:.1f}" for x, y in seg[1:]))
        return "".join(out)
    body = "\n".join(f'  <path d="{d(p)}" fill="{c}"/>' for p, c in shapes)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">\n  <rect width="1024" height="1024" fill="{BG}"/>\n{body}\n</svg>\n'


def mask(img, radius):
    """The iOS-style rounded square, for previews only. Shipped icons stay square."""
    m = Image.new("L", (img.width * SS, img.height * SS), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, m.width - 1, m.height - 1), radius * SS, fill=255)
    out = img.convert("RGBA")
    out.putalpha(m.resize(img.size, Image.LANCZOS))
    return out


def sheet(path):
    big, small, pad = 300, 60, 40
    names = list(VARIANTS)
    W = pad + len(names) * (big + pad)
    H = pad + big + pad + small + pad
    out = Image.new("RGB", (W, H), rgb("#E8E2D4"))
    for i, name in enumerate(names):
        art = VARIANTS[name][2]()
        x = pad + i * (big + pad)
        icon = render(art, 1024, 1024, BG)
        out.paste(mask(icon.resize((big, big), Image.LANCZOS), big * 0.225), (x, pad), mask(icon.resize((big, big), Image.LANCZOS), big * 0.225))
        s = mask(icon.resize((small, small), Image.LANCZOS), small * 0.225)
        out.paste(s, (x + (big - small) // 2, pad + big + pad), s)
    out.save(path)


def main():
    out = ROOT / "assets"
    variants = ROOT / "appstore" / "icon"
    variants.mkdir(parents=True, exist_ok=True)
    for name, (_, _, build) in VARIANTS.items():
        art = build()
        render(art, 1024, 1024, BG).convert("RGB").save(variants / f"{name}.png")
        (variants / f"{name}.svg").write_text(svg(art))
    sheet(variants / "sheet.png")

    art = VARIANTS[CHOSEN][2]()
    render(art, 1024, 1024, BG).convert("RGB").save(out / "icon.png")
    render(art, 1024, 672, None, scale=1.0, centre=True).save(out / "splash-icon.png")
    render(art, 96, 96, BG).convert("RGB").save(out / "favicon.png")
    print("wrote assets/icon.png, splash-icon.png, favicon.png and", len(VARIANTS), "variants in appstore/icon/")


if __name__ == "__main__":
    main()
