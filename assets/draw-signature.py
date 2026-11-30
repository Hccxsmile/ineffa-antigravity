"""Render the original Ineffa signature as transparent still and animated PNGs."""

from math import hypot
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

WIDTH, HEIGHT = 455, 165
SCALE = 4
OUTPUT_SCALE = 2
MOTION_SCALE = 1.5
ASSETS = Path(__file__).resolve().parent

# Each stroke is (start_xy, (cubic_segments...)).
# Segment format: (c1x, c1y, c2x, c2y, endx, endy[, pressure]).
STROKES = (
    # 1. Capital I: graceful Spencerian top plume with upturned right finial.
    ((34, 49), (
        (54, 30, 92, 20, 124, 23, .88),
        (138, 24, 148, 21, 156, 15, .58),
    )),
    # 2. Capital I: main slanted stem starting cleanly beneath the top plume,
    #    flowing into a soft boat-curve foot and connecting airily into 'n'.
    ((108, 24), (
        (95, 52, 76, 86, 58, 111, 1.26),
        (49, 122, 35, 122, 33, 115, .82),
        (31, 108, 46, 107, 62, 110, .72),
        (79, 113, 96, 102, 111, 82, .62),
        # 'n' first arch + downstroke
        (118, 72, 123, 64, 121, 72, .85),
        (117, 82, 110, 94, 106, 101, 1.02),
        # 'n' second arch + compound exit
        (116, 83, 130, 64, 142, 65, .74),
        (152, 66, 142, 87, 143, 97, 1.06),
        (145, 104, 158, 98, 169, 86, .66),
        # 'e' open loop
        (181, 74, 191, 64, 184, 61, .76),
        (175, 58, 161, 69, 160, 84, .96),
        (159, 98, 174, 103, 193, 91, .88),
        # First 'f': soaring ascender loop + straight slanted spine + descender loop
        (212, 79, 232, 47, 247, 22, .64),
        (255, 9, 247, 8, 238, 21, .86),
        (225, 40, 211, 77, 199, 111, 1.24),
        (191, 132, 181, 144, 176, 135, .84),
        (172, 127, 187, 114, 208, 103, .64),
        # Second 'f': slightly taller twin ascender for natural rhythm
        (231, 91, 254, 54, 273, 21, .66),
        (283, 5, 274, 5, 264, 19, .88),
        (250, 39, 236, 79, 224, 114, 1.25),
        (216, 135, 205, 147, 200, 137, .85),
        (196, 128, 214, 114, 238, 102, .64),
        # 'a': oval lead-in, bowl, stem, and serene rightward terminal flourish
        (255, 93, 272, 70, 290, 67, .80),
        (303, 65, 309, 72, 304, 78, .72),
        (301, 65, 282, 68, 273, 84, .92),
        (265, 98, 277, 104, 293, 94, .94),
        (303, 87, 311, 73, 316, 67, .92),
        (310, 82, 305, 98, 321, 98, 1.10),
        (342, 98, 372, 79, 402, 76, .78),
        (415, 75, 424, 79, 418, 86, .56),
    )),
    # 3. Clean crossbar spanning strictly across the twin 'ff' stems.
    ((196, 74), (
        (222, 72, 252, 67, 279, 66, .74),
    )),
    # 4. Tapered underline sweeping gently upward toward the star spark.
    ((64, 135), (
        (128, 126, 218, 123, 292, 124, .56),
        (348, 125, 388, 119, 416, 112, .72),
    )),
    # 5. Delicate four-point optical star glint at the tail.
    ((431, 100), ((431, 105, 430, 111, 429, 117, .66),)),
    ((421, 109), ((426, 109, 433, 108, 440, 108, .66),)),
)


def sample_curve(start, segment, steps=24):
    c1 = segment[:2]
    c2 = segment[2:4]
    end = segment[4:6]
    for index in range(1, steps + 1):
        t = index / steps
        u = 1 - t
        yield tuple(
            u**3 * start[axis] + 3 * u * u * t * c1[axis]
            + 3 * u * t * t * c2[axis] + t**3 * end[axis]
            for axis in range(2)
        )


def sampled_strokes():
    for start, curves in STROKES:
        segments = []
        pen = start
        for segment in curves:
            pressure = segment[6] if len(segment) == 7 else 1.0
            for point in sample_curve(pen, segment):
                distance = hypot(point[0] - pen[0], point[1] - pen[1])
                segments.append((pen, point, pressure, distance))
                pen = point
        yield segments


def position(point):
    x, y = point
    return (
        round((x + 6 + (74 - y) * .11) * SCALE),
        round((y + 13 - (x - 210) * .055) * SCALE),
    )


def build_ink_sheet(w, h):
    """Create a smooth iridescent ice-blue -> pearl -> soft-violet -> warm-gold ink sheet."""
    sheet = Image.new('RGBA', (w, h))
    px = sheet.load()
    for y in range(h):
        vy = y / max(1, h - 1)
        for x in range(w):
            vx = x / max(1, w - 1)
            if vx > 0.88 and 0.48 < vy < 0.86:
                # Warm champagne-amber starlight tint near the terminal star spark
                blend = min(1.0, (vx - 0.88) / 0.08)
                r = round((1 - blend) * 220 + blend * 250)
                g = round((1 - blend) * 218 + blend * 230)
                b = round((1 - blend) * 255 + blend * 190)
            else:
                # Top-left pure pearl (#f6fcff) -> luminous ice-cyan (#cceeff) -> soft lavender (#ded0ff)
                r = round(246 - 24 * vx + 12 * (vx * vx) - 5 * vy)
                g = round(252 - 36 * vx - 6 * vy)
                b = 255
            px[x, y] = (max(0, min(255, r)), max(0, min(255, g)), b, 255)
    return sheet


INK_SHEET = build_ink_sheet(WIDTH * SCALE, HEIGHT * SCALE)
GLOW_SHEET = Image.new('RGBA', (WIDTH * SCALE, HEIGHT * SCALE), (159, 216, 242, 255))
AURA_SHEET = Image.new('RGBA', (WIDTH * SCALE, HEIGHT * SCALE), (198, 178, 255, 255))


def render_frame(strokes, progress, output_scale=OUTPUT_SCALE):
    w, h = WIDTH * SCALE, HEIGHT * SCALE
    core_mask = Image.new('L', (w, h), 0)
    weighted_distance = sum(
        distance * (.48 + pressure * .52)
        for segments in strokes for _, _, pressure, distance in segments
    )
    remaining = progress * weighted_distance

    for segments in strokes:
        if remaining <= 0:
            break
        stroke_mask = Image.new('L', (w, h), 0)
        draw = ImageDraw.Draw(stroke_mask)
        length = sum(segment[3] for segment in segments)
        travelled = 0.0
        for a, b, pressure, distance in segments:
            if remaining <= 0:
                break
            if distance == 0:
                continue
            dx, dy = b[0] - a[0], b[1] - a[1]
            time = distance * (.48 + pressure * .52)
            fraction = min(1.0, remaining / time)
            endpoint = (a[0] + dx * fraction, a[1] + dy * fraction)
            taper = min(1.0, travelled / 8.5 + .28, (length - travelled) / 20.0 + .20)
            # Confident fountain-pen nib: poised hairlines on upstrokes, generous swell on downstrokes
            nib = 2.52 + max(0.0, (dy * .88 - dx * .22) / distance) * 3.55
            width = max(3, round(SCALE * nib * taper * pressure))
            shade = min(255, round((.84 + pressure * .16) * 255))
            start_px, end_px = position(a), position(endpoint)
            draw.line((start_px, end_px), fill=shade, width=width)
            radius = (width - 1) / 2.0
            draw.ellipse(
                (end_px[0] - radius, end_px[1] - radius, end_px[0] + radius, end_px[1] + radius),
                fill=shade,
            )
            travelled += distance
            remaining -= time
        core_mask = ImageChops.lighter(core_mask, stroke_mask)

    # Dual-stage optical luminescence: soft violet outer aura + crisp cyan halo + pearl core
    aura_mask = core_mask.filter(ImageFilter.GaussianBlur(radius=SCALE * 4.2))
    aura_mask = aura_mask.point(lambda v: min(255, round(v * 0.18)))
    glow_mask = core_mask.filter(ImageFilter.GaussianBlur(radius=SCALE * 2.1))
    glow_mask = glow_mask.point(lambda v: min(255, round(v * 0.34)))

    canvas = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    aura_layer = AURA_SHEET.copy()
    aura_layer.putalpha(aura_mask)
    glow_layer = GLOW_SHEET.copy()
    glow_layer.putalpha(glow_mask)
    ink_layer = INK_SHEET.copy()
    ink_layer.putalpha(core_mask)
    canvas = Image.alpha_composite(canvas, aura_layer)
    canvas = Image.alpha_composite(canvas, glow_layer)
    canvas = Image.alpha_composite(canvas, ink_layer)

    size = (round(WIDTH * output_scale), round(HEIGHT * output_scale))
    return canvas.resize(size, Image.Resampling.LANCZOS)


def main():
    strokes = list(sampled_strokes())
    still = render_frame(strokes, 1.0)
    still.save(ASSETS / 'ineffa-signature.png', optimize=True)
    frame_count = 76
    frames = [render_frame(strokes, 0.0, MOTION_SCALE)]
    for index in range(1, frame_count):
        t = index / frame_count
        progress = t * t * (3 - 2 * t)
        frames.append(render_frame(strokes, progress, MOTION_SCALE))
    frames.append(render_frame(strokes, 1.0, MOTION_SCALE))
    frames[0].save(
        ASSETS / 'ineffa-signature.apng',
        format='PNG',
        save_all=True,
        append_images=frames[1:],
        duration=[440] + [19] * (frame_count - 1) + [140],
        loop=1,
        optimize=True,
    )


if __name__ == '__main__':
    main()
