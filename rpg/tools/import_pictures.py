"""Convert portraits, item pictures and battle backgrounds.

Usage: python3 import_pictures.py OUT_DIR portraits.jpg items.jpg name=background.jpg ...
Output: portraits.png (4x3 of 128x154), items.png (6 of 96x96 in a row), name.png (640x360).
Captions painted into the sources are cropped away.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

from import_characters import foreground


def cutout(rgb, size, box):
    """Shrinks `box` (x0, y0, x1, y1) of the picture to `size` with the grey backdrop removed."""
    x0, y0, x1, y1 = box
    cell = rgb[y0:y1, x0:x1]
    solid = foreground(cell)
    labels, _ = nd.label(solid)
    solid &= np.bincount(labels.ravel())[labels] > 150
    rgba = np.dstack([cell, solid * 255]).astype(np.uint8)
    return shrink(Image.fromarray(rgba), size)


def shrink(image, size):
    small = np.asarray(image.convert("RGBa").resize(size, Image.BOX).convert("RGBA")).copy()
    small[..., 3] = np.where(small[..., 3] >= 128, 255, 0)
    return Image.fromarray(small)


def main(out, portraits, items, backgrounds):
    rgb = np.asarray(Image.open(portraits).convert("RGB")).astype(int)
    rgb = np.pad(rgb, ((16, 0), (0, 0), (0, 0)), mode="edge")
    sheet = Image.new("RGBA", (128 * 4, 154 * 3))
    for row, bottom in enumerate([604, 1317, 2001]):  # where the busts end
        for col in range(4):
            box = (col * 512, bottom - 616 + 16, col * 512 + 512, bottom + 16)
            sheet.paste(cutout(rgb, (128, 154), box), (col * 128, row * 154))
    sheet.save(out / "portraits.png", optimize=True)

    rgb = np.asarray(Image.open(items).convert("RGB")).astype(int)
    sheet = Image.new("RGBA", (96 * 6, 96))
    for index in range(6):
        row, col = divmod(index, 3)
        x0 = round(col * 2048 / 3) + 10
        y0, y1 = [(328, 1000), (1290, 1890)][row]
        full = cutout(rgb, (662, y1 - y0), (x0, y0, x0 + 662, y1))
        full = full.crop(full.getbbox())
        scale = 92 / max(full.size)
        icon = shrink(full, (round(full.width * scale), round(full.height * scale)))
        sheet.paste(icon, (index * 96 + (96 - icon.width) // 2, 94 - icon.height))
    sheet.save(out / "items.png", optimize=True)

    for pair in backgrounds:
        name, source = pair.split("=", 1)
        picture = Image.open(source).convert("RGB").resize((640, 360), Image.BOX)
        picture.quantize(192, dither=Image.Dither.NONE).save(out / f"{name}.png", optimize=True)


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4:])
