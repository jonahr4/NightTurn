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
  appstore/icon/gallery-round2.png, -round3.png, -round4.png, -final.png   the later rounds, labelled

The shipped icon is CHOSEN below (locked Dec 10 to crescent-final). To switch, change CHOSEN and run again.
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BG, RAISED, INK, DIM, ACCENT = "#151310", "#2A2621", "#F6F0E2", "#ADA392", "#E9912D"
SS = 4  # supersampling, for clean edges
CHOSEN = "crescent-final"  # locked Dec 10: D5's moon turned 10 degrees clockwise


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


# ---- round 2 (Dec 9 feedback on #21): the moonrise book with a moon, M* refinements, N and NT.

TALL_BOOK = dict(top=534, bottom=772, half=312, gap=26, sag=26, lift=40)


def tall_book(dy=0, rim=True):
    """Variant 2's taller, fuller book, with the dark rim that lifts it off anything behind."""
    b = TALL_BOOK
    shapes = []
    if rim:
        shapes += [(page(512, b["top"] - 28, b["bottom"] + 22, 512 - b["half"] - 30, b["sag"] + 4, b["lift"] + 4), BG),
                   (page(512, b["top"] - 28, b["bottom"] + 22, 512 + b["half"] + 30, b["sag"] + 4, b["lift"] + 4), BG)]
    shapes += open_book(512, b["top"], b["bottom"], b["half"], b["gap"], b["sag"], b["lift"], INK)
    return [(move(p, 0, dy), c) for p, c in shapes]


def svg_polygon(d):
    """Points of an SVG path made of M/H/V/L/Z only (the outlines in lib/mark.ts)."""
    import re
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


def mark_paths():
    import re
    src = (ROOT / "lib" / "mark.ts").read_text()
    found = dict(re.findall(r"(M_PATH|STAR_PATH) =\s*'([^']+)'", src))
    return poly(*svg_polygon(found["M_PATH"])), poly(*svg_polygon(found["STAR_PATH"]))


def scale(path, k, ox=0, oy=0):
    """Scale about (ox, oy)."""
    return [(seg[0],) + tuple((ox + (x - ox) * k, oy + (y - oy) * k) for x, y in seg[1:]) for seg in path]


def asterisk(cx, cy, size):
    """The orange asterisk from lib/mark.ts, centred on (cx, cy), `size` tall."""
    _, star = mark_paths()
    x0, y0, x1, y1 = bounds([(star, ACCENT)])
    k = size / (y1 - y0)
    return move(scale(star, k), cx - (x0 + x1) / 2 * k, cy - (y0 + y1) / 2 * k)


def fit(shapes, width, cx=512, cy=512):
    """Scale a group so its bounds are `width` wide, centred on (cx, cy)."""
    x0, y0, x1, y1 = bounds(shapes)
    k = width / (x1 - x0)
    return [(move(scale(p, k), cx - (x0 + x1) / 2 * k, cy - (y0 + y1) / 2 * k), c) for p, c in shapes]


# Serif letters in the M's hand: cap height 268 to 735, 38-high slab serifs, thin 44 hairline
# stems and a thick 120 stroke where the pen would press (the diagonal of N, the stem of T).
CAP, BASE, SERIF = 268, 735, 38


def rect(x0, y0, x1, y1):
    return poly((x0, y0), (x1, y0), (x1, y1), (x0, y1))


def letter_n(x=0):
    parts = [
        rect(184, CAP, 228, BASE),                     # left hairline
        rect(125, BASE - SERIF, 287, BASE),            # its foot
        rect(125, CAP, 320, CAP + SERIF),              # top-left serif, runs into the diagonal
        poly((184, CAP), (318, CAP), (648, BASE), (514, BASE)),  # thick diagonal
        rect(604, CAP, 648, BASE),                     # right hairline
        rect(545, CAP, 707, CAP + SERIF),              # top-right serif
    ]
    return [move(p, x, 0) for p in parts]


def letter_t(x=0, left_beak=True):
    bar = 52
    parts = [
        rect(0, CAP, 560, CAP + bar),                  # crossbar
    ] + ([rect(0, CAP, 40, CAP + 118)] if left_beak else []) + [  # left beak
        rect(520, CAP, 560, CAP + 118),                # right beak
        rect(220, CAP, 340, BASE),                     # thick stem
        rect(160, BASE - SERIF, 400, BASE),            # foot
    ]
    return [move(p, x, 0) for p in parts]


def ink(paths):
    return [(p, INK) for p in paths]


# Set A: the moonrise book, with a moon in place of the sun.

def tall_crescent():
    # The direct swap: variant 2's book, an orange crescent above it.
    shapes = [(crescent(512, 300, 150, 70, -52, 130), ACCENT)]
    return shapes + tall_book(dy=6)


def crescent_rising():
    # A big crescent rising behind the pages, where the sun was; the horns point up and right.
    shapes = [(crescent(478, 420, 196, 110, -40, 172), ACCENT)]
    return [(move(p, 0, -6), c) for p, c in shapes + tall_book(dy=0)]


def full_moon():
    # A whole moon clear of the book, with three shallow craters so it can't be a sun.
    deep = "#C47621"  # the accent, a step darker: craters only
    shapes = [(circle(512, 300, 148), ACCENT),
              (circle(462, 262, 34), deep), (circle(566, 330, 24), deep), (circle(480, 360, 16), deep)]
    return shapes + tall_book(dy=6)


def crescent_star():
    # Crescent plus the asterisk as a star: ties the night to the app's reading mark.
    shapes = [(crescent(452, 300, 138, 64, -48, 120), ACCENT), (asterisk(690, 236, 96), ACCENT)]
    return shapes + tall_book(dy=6)


# Set B: the M and asterisk, refined.

def m_star():
    # The old mark, rebalanced: larger, the pair centred as one, the asterisk pulled in.
    m, _ = mark_paths()
    return fit([(m, INK), (asterisk(830, 300, 150), ACCENT)], 660, cy=520)


def m_star_notch():
    # The asterisk drops into the M's notch, above the point where the diagonals meet.
    m, _ = mark_paths()
    return fit([(m, INK), (asterisk(450, 186, 130), ACCENT)], 640, cy=500)


def m_moon():
    # The M with a small crescent where the asterisk was.
    m, _ = mark_paths()
    return fit([(m, INK), (crescent(860, 300, 82, 40, -30, 70), ACCENT)], 660, cy=520)


# Set C: N and NT for NightTurn, same serif hand.

def n_star():
    return fit(ink(letter_n()) + [(asterisk(800, 300, 150), ACCENT)], 620, cy=520)


def n_moon():
    return fit(ink(letter_n()) + [(crescent(820, 300, 84, 40, -30, 72), ACCENT)], 620, cy=520)


def nt_star():
    # N and T sharing the top serif, so the pair reads as one mark.
    shapes = ink(letter_n()) + ink(letter_t(x=545, left_beak=False)) + [(asterisk(1185, 230, 130), ACCENT)]
    return fit(shapes, 760, cy=520)


ROUND2 = {
    "tall-crescent": ("A1 Tall book, crescent", "Variant 2's book with an orange crescent above it in place of the sun.", tall_crescent),
    "crescent-rising": ("A2 Crescent rising", "A large crescent rising behind the pages, where the sun was.", crescent_rising),
    "full-moon": ("A3 Full moon", "A whole moon clear of the book, with shallow craters so it can't read as a sun.", full_moon),
    "crescent-star": ("A4 Crescent and star", "Crescent plus the asterisk as a star, tying the night to the reading mark.", crescent_star),
    "m-star": ("B1 M*", "The old mark rebalanced: larger, centred as a pair, asterisk pulled in.", m_star),
    "m-star-notch": ("B2 M, asterisk in the notch", "The asterisk sits in the M's notch, over the meeting point.", m_star_notch),
    "m-moon": ("B3 M with crescent", "The M with a small crescent where the asterisk was.", m_moon),
    "n-star": ("C1 N*", "An N in the same serif hand, with the asterisk.", n_star),
    "n-moon": ("C2 N with crescent", "The N with a small crescent.", n_moon),
    "nt-star": ("C3 NT*", "N and T sharing a top line, with the asterisk.", nt_star),
}


# ---- round 3 (Dec 10 feedback on #21): variant 2's book and A2's rising crescent, in a series
# of moon sizes. Each moon is bigger and fuller than A2's, and every one keeps a real bite so it
# stays a crescent rather than variant 2's half disc. The bite is nearly as big as the moon (96%)
# so the horns stay sharp as it fills out.

def rising_moon(r, fullness, cy, cx=505):
    """A crescent of radius r whose widest point is `fullness` of the diameter (0.5 = half the
    disc showing), bitten from the upper right, its visible body centred on cx."""
    r2 = r * 0.96
    d = fullness * 2 * r - r + r2
    a = math.radians(-32)
    path = crescent(0, cy, r, d * math.cos(a), d * math.sin(a), r2)
    x0, _, x1, _ = bounds([(path, ACCENT)])
    return move(path, cx - (x0 + x1) / 2, 0)


def moon_size(r, fullness, cy):
    return lambda: [(rising_moon(r, fullness, cy), ACCENT)] + tall_book()


ROUND3 = {
    "crescent-d1": ("D1", "A touch bigger and fuller than A2.", moon_size(206, 0.40, 428)),
    "crescent-d2": ("D2", "Bigger again; the crescent a little thicker.", moon_size(216, 0.45, 432)),
    "crescent-d3": ("D3", "Half the disc showing, a clear deep bite.", moon_size(226, 0.50, 436)),
    "crescent-d4": ("D4", "Fuller: more moon than bite.", moon_size(236, 0.55, 440)),
    "crescent-d5": ("D5", "Near the limit: the bite starts to read as a notch.", moon_size(246, 0.60, 444)),
    "crescent-d6": ("D6", "Past the limit at 60 px: reads as a lump, not a crescent.", moon_size(256, 0.65, 448)),
}


# ---- round 4 (Dec 10 feedback on #21): D4 exactly, with its crescent turned clockwise in steps.
# The moon turns about its own centre (the centre of the full disc), so it stays in the same
# place behind the book; only the bite moves round. Book, size and colours are D4's.

def rotate(path, degrees, ox, oy):
    """Rotate about (ox, oy); positive is clockwise on screen (y runs down)."""
    a = math.radians(degrees)
    c, s = math.cos(a), math.sin(a)
    return [(seg[0],) + tuple((ox + (x - ox) * c - (y - oy) * s, oy + (x - ox) * s + (y - oy) * c)
                              for x, y in seg[1:]) for seg in path]


def d4_turned(degrees):
    return turned(236, 0.55, 440, degrees)  # D4


def turned(r, fullness, cy, degrees):
    """rising_moon(r, fullness, cy) over the tall book, turned clockwise about the disc's centre."""
    def build():
        moon = rising_moon(r, fullness, cy)
        # rising_moon draws the disc centred on (0, cy), then slides it sideways; undo the slide
        # to find the disc's centre
        r2 = r * 0.96
        d = fullness * 2 * r - r + r2
        a = math.radians(-32)
        x0, _, x1, _ = bounds([(crescent(0, cy, r, d * math.cos(a), d * math.sin(a), r2), ACCENT)])
        ox = 505 - (x0 + x1) / 2
        return [(rotate(moon, degrees, ox, cy), ACCENT)] + tall_book()
    return build


ROUND4 = {
    f"crescent-e{deg}": (f"E {deg}\u00b0", f"D4 with the crescent turned {deg}\u00b0 clockwise.", d4_turned(deg))
    for deg in (10, 20, 30, 45, 60)
}


# ---- final (Dec 10, the lock on #21): D5's moon size, turned 10 degrees clockwise like E10.
# Same book, palette and rotation about the disc's own centre as round 4.

FINAL = {
    "crescent-final": ("FINAL", "D5's moon turned 10\u00b0 clockwise. The locked pick.", turned(246, 0.60, 444, 10)),
}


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


def gallery(path):
    """Round 2 next to variant 2 for reference: one labelled row per set, large and home-screen size."""
    from PIL import ImageFont
    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia.ttf", 22)
    head = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia Bold.ttf", 26)
    rows = [
        ("Reference: variant 2 (Moonrise)", [("moonrise", "2 Moonrise", moonrise)]),
        ("A. Variant 2's book, with a moon", [(n, *ROUND2[n][0:1], ROUND2[n][2]) for n in ("tall-crescent", "crescent-rising", "full-moon", "crescent-star")]),
        ("B. M with asterisk", [(n, ROUND2[n][0], ROUND2[n][2]) for n in ("m-star", "m-star-notch", "m-moon")]),
        ("C. N and NT", [(n, ROUND2[n][0], ROUND2[n][2]) for n in ("n-star", "n-moon", "nt-star")]),
    ]
    big, small, pad, label, title = 240, 60, 36, 40, 48
    cols = max(len(r[1]) for r in rows)
    W = pad + cols * (big + small + pad * 2)
    row_h = title + big + label + pad
    out = Image.new("RGB", (W, pad + len(rows) * row_h), rgb("#E8E2D4"))
    d = ImageDraw.Draw(out)
    for r, (heading, items) in enumerate(rows):
        y = pad + r * row_h
        d.text((pad, y), heading, font=head, fill=rgb(BG))
        for i, (_, name, build) in enumerate(items):
            x = pad + i * (big + small + pad * 2)
            icon = render(build(), 1024, 1024, BG)
            b = mask(icon.resize((big, big), Image.LANCZOS), big * 0.225)
            out.paste(b, (x, y + title), b)
            sm = mask(icon.resize((small, small), Image.LANCZOS), small * 0.225)
            out.paste(sm, (x + big + pad // 2, y + title + big - small), sm)
            d.text((x, y + title + big + 8), name, font=font, fill=rgb("#3A342C"))
    out.save(path)


def gallery_round3(path):
    """Set D beside variant 2 and A2, for scale."""
    from PIL import ImageFont
    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia.ttf", 22)
    head = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia Bold.ttf", 26)
    rows = [
        ("Reference: variant 2 (Moonrise) and A2 (Crescent rising)",
         [("2 Moonrise", moonrise), ("A2 Crescent rising", crescent_rising)]),
        ("D. Moon sizes, smallest to largest", [(ROUND3[n][0], ROUND3[n][2]) for n in list(ROUND3)[:3]]),
        ("", [(ROUND3[n][0], ROUND3[n][2]) for n in list(ROUND3)[3:]]),
    ]
    big, small, pad, label, title = 240, 60, 36, 40, 48
    cols = max(len(r[1]) for r in rows)
    W = pad + cols * (big + small + pad * 2)
    row_h = title + big + label + pad
    out = Image.new("RGB", (W, pad + len(rows) * row_h), rgb("#E8E2D4"))
    d = ImageDraw.Draw(out)
    for r, (heading, items) in enumerate(rows):
        y = pad + r * row_h
        d.text((pad, y), heading, font=head, fill=rgb(BG))
        for i, (name, build) in enumerate(items):
            x = pad + i * (big + small + pad * 2)
            icon = render(build(), 1024, 1024, BG)
            b = mask(icon.resize((big, big), Image.LANCZOS), big * 0.225)
            out.paste(b, (x, y + title), b)
            sm = mask(icon.resize((small, small), Image.LANCZOS), small * 0.225)
            out.paste(sm, (x + big + pad // 2, y + title + big - small), sm)
            d.text((x, y + title + big + 8), name, font=font, fill=rgb("#3A342C"))
    out.save(path)


def gallery_round4(path):
    """Set E beside D4 at 0 degrees."""
    from PIL import ImageFont
    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia.ttf", 22)
    head = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia Bold.ttf", 26)
    e = [(ROUND4[n][0], ROUND4[n][2]) for n in ROUND4]
    rows = [
        ("Reference: D4 (0\u00b0)  |  E. D4's crescent turned clockwise", [("D4  0\u00b0", ROUND3["crescent-d4"][2])] + e[:2]),
        ("", e[2:]),
    ]
    big, small, pad, label, title = 240, 60, 36, 40, 48
    cols = max(len(r[1]) for r in rows)
    W = pad + cols * (big + small + pad * 2)
    row_h = title + big + label + pad
    out = Image.new("RGB", (W, pad + len(rows) * row_h), rgb("#E8E2D4"))
    d = ImageDraw.Draw(out)
    for r, (heading, items) in enumerate(rows):
        y = pad + r * row_h
        d.text((pad, y), heading, font=head, fill=rgb(BG))
        for i, (name, build) in enumerate(items):
            x = pad + i * (big + small + pad * 2)
            icon = render(build(), 1024, 1024, BG)
            b = mask(icon.resize((big, big), Image.LANCZOS), big * 0.225)
            out.paste(b, (x, y + title), b)
            sm = mask(icon.resize((small, small), Image.LANCZOS), small * 0.225)
            out.paste(sm, (x + big + pad // 2, y + title + big - small), sm)
            d.text((x, y + title + big + 8), name, font=font, fill=rgb("#3A342C"))
    out.save(path)


def gallery_final(path):
    """The locked pick beside D5 (its size) and E10 (its turn)."""
    from PIL import ImageFont
    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia.ttf", 22)
    head = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia Bold.ttf", 26)
    rows = [
        ("FINAL (locked): D5's moon turned 10\u00b0, beside D5 and E10",
         [("FINAL  (locked pick)", FINAL["crescent-final"][2]),
          ("D5  0\u00b0", ROUND3["crescent-d5"][2]),
          ("E10  (D4 at 10\u00b0)", ROUND4["crescent-e10"][2])]),
    ]
    big, small, pad, label, title = 240, 60, 36, 40, 48
    cols = max(len(r[1]) for r in rows)
    W = pad + cols * (big + small + pad * 2)
    row_h = title + big + label + pad
    out = Image.new("RGB", (W, pad + len(rows) * row_h), rgb("#E8E2D4"))
    d = ImageDraw.Draw(out)
    for r, (heading, items) in enumerate(rows):
        y = pad + r * row_h
        d.text((pad, y), heading, font=head, fill=rgb(BG))
        for i, (name, build) in enumerate(items):
            x = pad + i * (big + small + pad * 2)
            icon = render(build(), 1024, 1024, BG)
            b = mask(icon.resize((big, big), Image.LANCZOS), big * 0.225)
            out.paste(b, (x, y + title), b)
            sm = mask(icon.resize((small, small), Image.LANCZOS), small * 0.225)
            out.paste(sm, (x + big + pad // 2, y + title + big - small), sm)
            d.text((x, y + title + big + 8), name, font=font, fill=rgb("#3A342C"))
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
    for name, (_, _, build) in ROUND2.items():
        art = build()
        render(art, 1024, 1024, BG).convert("RGB").save(variants / f"{name}.png")
        (variants / f"{name}.svg").write_text(svg(art))
    gallery(variants / "gallery-round2.png")
    for name, (_, _, build) in ROUND3.items():
        art = build()
        render(art, 1024, 1024, BG).convert("RGB").save(variants / f"{name}.png")
        (variants / f"{name}.svg").write_text(svg(art))
    gallery_round3(variants / "gallery-round3.png")
    for name, (_, _, build) in ROUND4.items():
        art = build()
        render(art, 1024, 1024, BG).convert("RGB").save(variants / f"{name}.png")
        (variants / f"{name}.svg").write_text(svg(art))
    gallery_round4(variants / "gallery-round4.png")
    for name, (_, _, build) in FINAL.items():
        art = build()
        render(art, 1024, 1024, BG).convert("RGB").save(variants / f"{name}.png")
        (variants / f"{name}.svg").write_text(svg(art))
    gallery_final(variants / "gallery-final.png")

    art = {**VARIANTS, **ROUND2, **ROUND3, **ROUND4, **FINAL}[CHOSEN][2]()
    render(art, 1024, 1024, BG).convert("RGB").save(out / "icon.png")
    render(art, 1024, 672, None, scale=1.0, centre=True).save(out / "splash-icon.png")
    render(art, 96, 96, BG).convert("RGB").save(out / "favicon.png")
    print("wrote assets/icon.png, splash-icon.png, favicon.png and", len(VARIANTS) + len(ROUND2) + len(ROUND3) + len(ROUND4) + len(FINAL), "variants in appstore/icon/")


if __name__ == "__main__":
    main()
