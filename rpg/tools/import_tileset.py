"""Convert a generated 8x6 tile sheet (grey backdrop) into transparent tilesets.

Usage: python3 import_tileset.py source.png small.png large.png
small: 48px per cell, for ground and small props.
large: 96px per cell, for buildings, so that doors are taller than the characters.
Painted light discs around the lamp and camp fire are removed; the game draws light itself.
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

COLS, ROWS = 8, 6
OPAQUE = {(0, c) for c in range(8)} | {(2, c) for c in range(4, 8)} | {(4, 2), (4, 4), (4, 5), (5, 0)}


# Objects you can see through; elsewhere a flat patch inside the outline is stone or metal.
POROUS = {(3, 3), (3, 4), (3, 5), (4, 7), (5, 1), (5, 3)}


def allowed_area(pos, xx, yy):
    """Where backdrop may exist in cells whose stone or metal runs off the cell edge."""
    if pos in {(1, 0), (1, 1)}:
        return yy < 0.24
    if pos == (1, 2):
        return (yy < 0.27) | (xx > 0.49)
    if pos == (1, 3):
        return (yy < 0.27) | (xx < 0.51)
    if pos == (2, 0):
        return yy < 0.16
    if pos in {(5, 4), (5, 5)}:
        return (yy < 0.09) | (yy > 0.95)
    if pos == (5, 6):
        return yy < 0.30
    return np.ones_like(xx, bool)


def smooth_backdrop(rgb, pos, area):
    """The backdrop is locally flat and slightly purple-grey; stone is textured and yellower."""
    f = rgb.astype(float)
    total = f.sum(2)
    mean = nd.uniform_filter(total, 7)
    std = np.sqrt(np.maximum(nd.uniform_filter(total**2, 7) - mean**2, 0))
    r, g, b = (nd.uniform_filter(f[..., i], 7) for i in range(3))
    seed = (std < 14) & (mean > 270) & (mean < 440) & (g - b < 11) & (g - b > -4) & (r - g < 10) & (r - g > -3)
    seed = nd.binary_opening(seed & area, iterations=2)
    labels, _ = nd.label(seed)
    sizes = np.bincount(labels.ravel())
    if pos in POROUS:
        seed &= sizes[labels] > 90
    else:
        edge = np.unique(np.concatenate([labels[0:3].ravel(), labels[-3:].ravel(), labels[:, :3].ravel(), labels[:, -3:].ravel()]))
        seed &= np.isin(labels, edge) & (sizes[labels] > 400)
    # Grow through the soft shadow up to the dark outline.
    halo = (total > 200) & (total < 460) & (rgb.max(2) - rgb.min(2) < 26)
    return nd.binary_dilation(seed, iterations=14, mask=halo & area)


def leftover(pos, cell, xx, yy):
    """Shaded scraps of backdrop outside the outline, which the flood fill cannot tell from stone."""
    grey = (cell.max(2) - cell.min(2) < 30) & (cell.sum(2) > 150)
    side = np.abs(xx - 0.5)
    if pos == (3, 4):
        return grey
    if pos in {(2, 1), (2, 2), (2, 3)}:
        above_eaves = yy < 0.055 + np.maximum(side - 0.03, 0) * 0.66
        return grey & (above_eaves | (side > 0.462) | (side > 0.40) & (yy > 0.945))
    if pos == (5, 1):
        return grey & (xx < 0.085)
    if pos in {(5, 3), (5, 4), (5, 5)}:
        return yy < 0.052
    return np.zeros_like(xx, bool)


def cut(cell, pos):
    if pos in OPAQUE:
        return np.ones(cell.shape[:2], bool)
    r, g, b = (cell[..., i] for i in range(3))
    total = cell.sum(2)
    yy, xx = np.mgrid[: cell.shape[0], : cell.shape[1]] / cell.shape[0]
    if pos == (4, 3):  # camp fire
        flame = (r > 170) & (b < 58) | (g > 140) & (r > 215)
        flame &= (xx > 0.32) & (xx < 0.70) & (yy > 0.25) & (yy < 0.74)
        logs = (g > r * 0.52) & (total < 520) & (r - b < 95) & (yy > 0.65) & (yy < 0.91) & (xx > 0.21) & (xx < 0.79)
        logs &= (r < 125) | (g > r * 0.62)
        solid = nd.binary_closing(nd.binary_opening(flame | logs, iterations=2), iterations=4)
    elif pos == (4, 1):  # lit lamp: keep what is connected to the dark frame
        near_post = np.abs(xx - 0.5) < np.where(yy < 0.40, 0.155, 0.10)
        disc = (r > 215) & (g > 150) & (yy < 0.72)
        frame = near_post & ~disc & ~smooth_backdrop(cell, pos, allowed_area(pos, xx, yy)) & (yy > 0.06) & (yy < 0.96)
        frame &= (total < 330) | (yy < 0.42)
        solid = nd.binary_fill_holes(nd.binary_opening(frame, iterations=2))
    else:
        solid = ~smooth_backdrop(cell, pos, allowed_area(pos, xx, yy))
    if pos == (3, 1):
        solid &= yy < 0.90  # light spilling in from the lamp below
    solid &= ~leftover(pos, cell, xx, yy)
    labels, _ = nd.label(solid)
    return solid & (np.bincount(labels.ravel())[labels] > 200)


def shrink(cell, solid, tile):
    step = cell.shape[0] // tile
    out = np.zeros((tile, tile, 4), np.uint8)
    for y in range(tile):
        for x in range(tile):
            block = np.s_[y * step:(y + 1) * step, x * step:(x + 1) * step]
            if solid[block].mean() >= 0.5:
                out[y, x] = (*np.median(cell[block][solid[block]], axis=0).astype(int), 255)
    return out


def main(source, small, large):
    rgb = np.asarray(Image.open(source).convert("RGB")).astype(int)
    size = rgb.shape[1] // COLS
    assert rgb.shape[:2] == (size * ROWS, size * COLS) and size % 96 == 0, rgb.shape
    sheets = {48: small, 96: large}
    out = {t: np.zeros((t * ROWS, t * COLS, 4), np.uint8) for t in sheets}
    for r in range(ROWS):
        for c in range(COLS):
            cell = rgb[r * size:(r + 1) * size, c * size:(c + 1) * size]
            solid = cut(cell, (r, c))
            for t in sheets:
                out[t][r * t:(r + 1) * t, c * t:(c + 1) * t] = shrink(cell, solid, t)
    for t, path in sheets.items():
        Image.fromarray(out[t]).save(path, optimize=True)


if __name__ == "__main__":
    main(*sys.argv[1:4])
