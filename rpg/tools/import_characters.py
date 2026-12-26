"""Convert generated 2048x2048 character sheets (4x5 poses on grey) into game sheets.

Usage: python3 import_characters.py OUT_DIR name=source.png[:layout] ...
Layouts: walk (default) 4x5 frames of 80x80, feet on (40, 76). Rows: down, up, left, right, action.
         enemies 4x5 frames of 96x96, feet on (48, 92); boss_drama 4x2 frames of 96x96; pair 2x1 of 80x80.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROW_Y = [398, 807, 1215, 1626, 2033]  # sole line of each row in the source
# centres: body centre of each cell; scale: source pixels per game pixel
LAYOUTS = {
    "walk": dict(frame=80, foot=(40, 76), scale=16 / 3, soles=ROW_Y, centres=[[208, 754, 1275, 1794]] * 5),
    "enemies": dict(frame=96, foot=(48, 92), scale=16 / 3, soles=ROW_Y, centres=[[256, 768, 1286, 1790]] * 5),
    # Drawn larger than the other sheets; the scale brings the officer back to his usual height.
    "boss_drama": dict(frame=96, foot=(48, 92), scale=8.15, soles=[858, 1768],
                       centres=[[284, 779, 1250, 1791], [270, 768, 1283, 1802]]),
    "pair": dict(frame=80, foot=(40, 76), scale=22.7, soles=[1791], centres=[[552, 1554]]),
}


def foreground(rgb):
    """True where a pixel belongs to a character: everything the grey backdrop cannot reach."""
    total = rgb.sum(2)
    spread = rgb.max(2) - rgb.min(2)
    greyish = (total > 175) & (total < 445) & (spread < 34)
    # Shrink first so the backdrop cannot leak into grey hair through a broken outline.
    core = nd.binary_erosion(greyish, iterations=5, border_value=1)
    labels, _ = nd.label(core)
    backdrop = labels == np.bincount(labels[core]).argmax()
    backdrop = nd.binary_dilation(backdrop, iterations=8, mask=greyish)
    # Pockets of backdrop enclosed by a limb or tool. The backdrop is a slightly warm grey,
    # which separates it from neutral/bluish grey hair, steel and goggles.
    red, green, blue = (nd.uniform_filter(rgb[..., i].astype(float), 9) for i in range(3))
    warm = red - blue
    even = np.abs((red - green) - (green - blue)) < 5
    tint = np.median(warm[backdrop])
    if tint > 5:
        flat = (warm > 5) & (warm < 15) & even
    else:  # neutral grey sheets: only truly flat patches of the backdrop colour
        level = total.astype(float)
        mean = nd.uniform_filter(level, 7)
        noise = np.sqrt(np.maximum(nd.uniform_filter(level**2, 7) - mean**2, 0))
        flat = (np.abs(warm - tint) < 5) & (noise < 9) & (np.abs(mean - np.median(level[backdrop])) < 30)
    flat &= (total > 270) & (total < 440) & ~backdrop
    near, count = nd.label(nd.binary_opening(flat, iterations=4))
    pockets = np.zeros_like(backdrop)
    for index, box in enumerate(nd.find_objects(near), 1):
        part = near[box] == index
        if part.sum() > 250 and total[box][part].std() < 45:
            pockets[box] |= part
    pockets = nd.binary_dilation(pockets, iterations=10, mask=greyish)
    return ~(backdrop | pockets)


def convert(source, target, layout="walk"):
    spec = LAYOUTS[layout]
    frame, (foot_x, foot_y), scale = spec["frame"], spec["foot"], spec["scale"]
    rgb = np.asarray(Image.open(source).convert("RGB")).astype(int)
    if rgb.shape[:2] != (2048, 2048):
        raise SystemExit(f"{source}: expected 2048x2048, got {rgb.shape[1]}x{rgb.shape[0]}")
    solid = foreground(rgb)
    labels, _ = nd.label(solid)
    solid &= np.bincount(labels.ravel())[labels] > 60  # specks
    # Detached dark scribbles are generation glitches; bright ones are tears, sparks, breath.
    labels, _ = nd.label(solid)
    for index, box in enumerate(nd.find_objects(labels), 1):
        part = labels[box] == index
        if part.sum() < 4000 and np.median(rgb[box].sum(2)[part]) < 240:
            solid[box] &= ~part
    # Give every shape to the closest cell so that wide poses do not leak into neighbours.
    labels, _ = nd.label(solid)
    owner = {}
    for index, box in enumerate(nd.find_objects(labels), 1):
        cy, cx = ((box[0].start + box[0].stop) / 2, (box[1].start + box[1].stop) / 2)
        cells = ((abs(cx - x) + 1.5 * abs(cy + 170 - sole), (r, c))
                 for r, sole in enumerate(spec["soles"]) for c, x in enumerate(spec["centres"][r]))
        owner.setdefault(min(cells)[1], []).append(index)
    rows, cols = len(spec["soles"]), len(spec["centres"][0])
    out = np.zeros((frame * rows, frame * cols, 4), np.uint8)
    for (row, col), shapes in owner.items():
        mine = np.isin(labels, shapes)
        sole, centre = spec["soles"][row], spec["centres"][row][col]
        for y in range(frame):
            y0 = round(sole + (y - foot_y) * scale)
            y1 = round(sole + (y + 1 - foot_y) * scale)
            if y1 <= 0 or y0 >= 2048:
                continue
            for x in range(frame):
                x0 = round(centre + (x - foot_x) * scale)
                x1 = round(centre + (x + 1 - foot_x) * scale)
                if x0 < 0 or x1 > 2048:
                    continue
                block = np.s_[max(y0, 0):y1, x0:x1]
                mask = mine[block]
                if mask.mean() >= 0.5:
                    colour = np.median(rgb[block][mask], axis=0)
                    out[row * frame + y, col * frame + x] = (*colour.astype(int), 255)
    image = Image.fromarray(out)
    image.save(target, optimize=True)


if __name__ == "__main__":
    out_dir = Path(sys.argv[1])
    for pair in sys.argv[2:]:
        name, source = pair.split("=", 1)
        source, _, layout = source.partition(":")
        convert(source, out_dir / f"{name}.png", layout or "walk")
        print(name)
