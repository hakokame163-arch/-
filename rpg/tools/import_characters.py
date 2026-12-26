"""Convert generated 2048x2048 character sheets (4x5 poses on grey) into game sheets.

Usage: python3 import_characters.py OUT_DIR name=source.png [name=source.png ...]
Output: transparent PNG, 4 columns x 5 rows of 80x80 frames, feet on (40, 76).
Rows: down, up, left, right, action (3 poses).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

FRAME, FOOT_X, FOOT_Y = 80, 40, 76
SCALE = 16 / 3  # source pixels per game pixel
COL_X = [208, 754, 1275, 1794]  # body centre of each column in the source
ROW_Y = [398, 807, 1215, 1626, 2033]  # sole line of each row in the source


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
    flat = (warm > 5) & (warm < 15) & even & (total > 270) & (total < 440) & ~backdrop
    near, count = nd.label(nd.binary_opening(flat, iterations=4))
    pockets = np.zeros_like(backdrop)
    for index, box in enumerate(nd.find_objects(near), 1):
        part = near[box] == index
        if part.sum() > 250 and total[box][part].std() < 45:
            pockets[box] |= part
    pockets = nd.binary_dilation(pockets, iterations=10, mask=greyish)
    return ~(backdrop | pockets)


def convert(source, target):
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
    out = np.zeros((FRAME * 5, FRAME * 4, 4), np.uint8)
    for row, sole in enumerate(ROW_Y):
        for col, centre in enumerate(COL_X):
            if row == 4 and col == 3:
                continue
            for y in range(FRAME):
                y0 = round(sole + (y - FOOT_Y) * SCALE)
                y1 = round(sole + (y + 1 - FOOT_Y) * SCALE)
                if y1 <= 0 or y0 >= 2048:
                    continue
                for x in range(FRAME):
                    x0 = round(centre + (x - FOOT_X) * SCALE)
                    x1 = round(centre + (x + 1 - FOOT_X) * SCALE)
                    if x0 < 0 or x1 > 2048:
                        continue
                    block = np.s_[max(y0, 0):y1, x0:x1]
                    mask = solid[block]
                    if mask.mean() >= 0.5:
                        colour = np.median(rgb[block][mask], axis=0)
                        out[row * FRAME + y, col * FRAME + x] = (*colour.astype(int), 255)
    image = Image.fromarray(out)
    image.save(target, optimize=True)


if __name__ == "__main__":
    out_dir = Path(sys.argv[1])
    for pair in sys.argv[2:]:
        name, source = pair.split("=", 1)
        convert(source, out_dir / f"{name}.png")
        print(name)
