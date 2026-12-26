"""Convert a 2x2 sheet of ground textures into seamless 192x192 (4x4 tiles) textures.

Usage: python3 import_ground.py source.png target.png
Output: 768x192 strip: dirt, dirt_dark, cobble, iron_floor.
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

SIZE = 192


def even_light(tex):
    """Remove broad light and dark bands, which show up as stripes when repeated."""
    broad = nd.gaussian_filter(tex, (11, 16, 0), mode="wrap")
    return tex - 0.85 * (broad - tex.mean((0, 1)))


def heal(tex, axis, rng):
    """Hide the wrap seam under a patch from the texture's middle, with a ragged edge."""
    patch = np.roll(tex, SIZE // 2 - 17, axis=axis)
    dist = np.minimum(np.arange(SIZE), SIZE - 1 - np.arange(SIZE)).astype(float)
    dist = dist[:, None] if axis == 0 else dist[None, :]
    ragged = nd.gaussian_filter(rng.standard_normal((SIZE, SIZE)), 3, mode="wrap")
    use = dist + 5 * ragged / ragged.std() < 14
    # The patch has its own seam far from the border, so it is never copied.
    return np.where(use[..., None], patch, tex)


def main(source, target):
    sheet = Image.open(source).convert("RGB").resize((SIZE * 2, SIZE * 2), Image.BOX)
    sheet = np.asarray(sheet).astype(float)
    rng = np.random.default_rng(7)
    out = []
    for index in range(4):
        r, c = divmod(index, 2)
        tex = sheet[r * SIZE:(r + 1) * SIZE, c * SIZE:(c + 1) * SIZE]
        if index < 2:
            if index == 1:  # drawn as 2x2 copies with a hard vertical seam in the middle
                tex = np.roll(tex, SIZE // 2, axis=1)
                tex = np.roll(heal(np.roll(tex, SIZE // 2, axis=1), 1, rng), SIZE // 2, axis=1)
                tex = heal(tex, 1, rng)
            else:
                tex = heal(tex, 1, rng)
            tex = heal(even_light(tex), 0, rng)
        out.append(tex)
    Image.fromarray(np.clip(np.hstack(out), 0, 255).round().astype(np.uint8)).save(target, optimize=True)


if __name__ == "__main__":
    main(*sys.argv[1:3])
