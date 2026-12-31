"""Convert the generated 2048x2048 scenery sheets into one atlas per sheet plus src/data/atlas.json.

Usage: python3 import_scenery.py houses.jpg landmarks.jpg cliffs.jpg outdoor.jpg furniture.jpg walls.jpg grounds.jpg
Run from rpg/. Captions painted into the sources lie outside the cells and are dropped.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

OUT = Path("public/assets/scenery")

# name: (x0, y0, x1, y1, source pixels per game pixel)
HOUSES = {
    "house_shack": (0, 0, 1024, 940, 3.2), "house_plank": (1024, 0, 2048, 940, 3.2),
    "house_long": (0, 1024, 1024, 2048, 3.2), "house_tall": (1024, 1024, 2048, 2048, 3.2),
}
LANDMARKS = {
    "bureau_front": (0, 0, 2048, 1000, 3.2), "smithy": (0, 1256, 1024, 2048, 2.9),
    "watchtower_tall": (1230, 1050, 2048, 2048, 3.2),
}
CLIFFS = {"cliff_mine": (0, 100, 2048, 950, 8 / 3), "wall_gate": (0, 1120, 2048, 1960, 3.2)}


def cells(names, rows, scale, **special):
    grid = {}
    for index, name in enumerate(names.split()):
        (y0, y1), col = rows[index // 4], index % 4
        grid[name] = (col * 512, y0, col * 512 + 512, y1, special.get(name, scale))
    return grid


OUTDOOR = cells(
    "tree_big tree_small rock_big rocks_small bush stump haystack scarecrow "
    "minecart ore rail_v rail_h fence_slant wall_slant steps bridge",
    [(0, 440), (500, 950), (1014, 1458), (1524, 1968)], 3.4, tree_big=2.7, rock_big=3.2, steps=3.2, bridge=3.2,
)
FURNITURE = cells(
    "bed table chair cradle cupboard stove jar rug anvil workbench bellows rack desk throne ledgers desk_lamp",
    [(0, 424), (485, 934), (998, 1444), (1510, 1957)], 4, bed=3.6, bellows=5, desk_lamp=6, throne=4.2, desk=3.6,
)
FILLED = {"steps", "anvil", "rock_big", "rocks_small", "ore", "minecart", "stove"}
WALLS = {"wall_house": 0, "wall_smithy": 1, "wall_mine": 2, "wall_bureau": 3}


def load(source):
    image = Image.open(source).convert("RGB")
    if image.size != (2048, 2048):
        raise SystemExit(f"{source}: expected 2048x2048, got {image.size}")
    return np.asarray(image).astype(int)


def solid_mask(rgb):
    """True where something is drawn on the flat grey backdrop."""
    level = nd.median_filter(rgb.sum(2), 5).astype(float)
    spread = nd.uniform_filter((rgb.max(2) - rgb.min(2)).astype(float), 5)
    mode = np.bincount(level.astype(int).ravel()).argmax()
    mean = nd.uniform_filter(level, 7)
    rough = np.sqrt(np.maximum(nd.uniform_filter(level**2, 7) - mean**2, 0))
    near = (np.abs(level - mode) < 42) & (spread < 16)
    core = near & (rough < 9)
    core = nd.binary_opening(core, iterations=2)
    labels, _ = nd.label(core)
    size = np.bincount(labels.ravel())
    size[0] = 0
    found = (size > 220)[labels]
    plain = nd.binary_opening((np.abs(level - mode) < 20) & (spread < 9) & (rough < 6), iterations=1)
    labels, _ = nd.label(plain)
    size = np.bincount(labels.ravel())
    size[0] = 0
    found |= (size > 60)[labels]  # small gaps between beams
    backdrop = nd.binary_dilation(found, iterations=7, mask=near)
    solid = ~backdrop
    labels, _ = nd.label(solid)
    solid &= np.bincount(labels.ravel())[labels] > 90
    return solid


def cut(rgb, solid, box, fill=False):
    x0, y0, x1, y1, scale = box
    if fill:  # grey stone and steel without gaps
        solid = solid.copy()
        solid[y0:y1, x0:x1] = nd.binary_fill_holes(nd.binary_closing(solid[y0:y1, x0:x1], iterations=6))
    ys, xs = np.nonzero(solid[y0:y1, x0:x1])
    x0, x1, y0, y1 = x0 + xs.min(), x0 + xs.max() + 1, y0 + ys.min(), y0 + ys.max() + 1
    rgba = np.dstack([rgb[y0:y1, x0:x1], solid[y0:y1, x0:x1] * 255]).astype(np.uint8)
    return shrink(Image.fromarray(rgba), (round((x1 - x0) / scale), round((y1 - y0) / scale)))


def shrink(image, size):
    small = np.asarray(image.convert("RGBa").resize(size, Image.BOX).convert("RGBA")).copy()
    small[..., 3] = np.where(small[..., 3] >= 128, 255, 0)
    small[small[..., 3] == 0] = 0
    return Image.fromarray(small)


def save_atlas(name, pictures, index):
    """Packs pictures on shelves up to 1024 wide."""
    x = y = shelf = 0
    places = {}
    for key, picture in sorted(pictures.items(), key=lambda kv: -kv[1].height):
        if x and x + picture.width > 1024:
            x, y, shelf = 0, y + shelf + 2, 0
        places[key] = (x, y)
        x, shelf = x + picture.width + 2, max(shelf, picture.height)
    width = max(places[k][0] + p.width for k, p in pictures.items())
    sheet = Image.new("RGBA", (width, y + shelf))
    for key, picture in pictures.items():
        sheet.paste(picture, places[key])
        index[key] = {"src": f"assets/scenery/{name}.png", "rect": [*places[key], *picture.size]}
    sheet.save(OUT / f"{name}.png", optimize=True)


def main(houses, landmarks, cliffs, outdoor, furniture, walls, grounds):
    OUT.mkdir(parents=True, exist_ok=True)
    index = {}
    for name, source, boxes in [
        ("houses", houses, HOUSES), ("landmarks", landmarks, LANDMARKS), ("cliffs", cliffs, CLIFFS),
        ("outdoor", outdoor, OUTDOOR), ("furniture", furniture, FURNITURE),
    ]:
        rgb = load(source)
        solid = solid_mask(rgb)
        pictures = {key: cut(rgb, solid, box, key in FILLED) for key, box in boxes.items()}
        if name == "cliffs":
            # Mirrored ends continue the rock and the wall beyond the picture without a seam.
            for key, side, reach in [("cliff_mine", "cliff", 240), ("wall_gate", "wall", 168)]:
                whole = pictures[key]
                mirror = Image.Transpose.FLIP_LEFT_RIGHT
                for end, x in [("left", 0), ("right", whole.width - reach)]:
                    piece = whole.crop((x, 0, x + reach, whole.height))
                    run = Image.new("RGBA", (reach * 2, whole.height))  # repeats seamlessly
                    run.paste(piece, (0 if end == "left" else reach, 0))
                    run.paste(piece.transpose(mirror), (reach if end == "left" else 0, 0))
                    pictures[f"{side}_run_{end}"] = run
        if name == "outdoor":  # rails become exactly two tiles long, cut at whole sleepers
            v, h = pictures["rail_v"], pictures["rail_h"]
            pictures["rail_v"] = v.resize((v.width, 96), Image.NEAREST)
            pictures["rail_h"] = h.crop((0, 0, round(h.width * 7 / 8), h.height)).resize((96, h.height), Image.NEAREST)
            del pictures["fence_slant"], pictures["wall_slant"]
        save_atlas(name, pictures, index)

    rgb = load(walls)
    solid = nd.binary_opening((np.abs(rgb.sum(2) - np.median(rgb[:60].sum(2))) > 30).mean(1) > 0.6, iterations=10)
    bands, _ = nd.label(solid)
    strips = {}
    for key, order in WALLS.items():
        ys = np.nonzero(bands == order + 1)[0]
        strip = Image.fromarray(rgb[ys[0] + 3:ys[-1] - 2].astype(np.uint8)).convert("RGBA")
        strips[key] = strip.resize((576, 108), Image.BOX)
    save_atlas("walls", strips, index)

    size = 288  # game pixels for each 1024x1024 quarter
    quarters = Image.fromarray(load(grounds).astype(np.uint8)).resize((size * 2, size * 2), Image.BOX)
    strip = Image.new("RGB", (size * 4, size))
    for i in range(4):
        x, y = i % 2 * size, i // 2 * size
        strip.paste(quarters.crop((x, y, x + size, y + size)), (i * size, 0))
    strip.save(OUT / "ground.png", optimize=True)

    lines = [f"  {json.dumps(k)}: {json.dumps(v)}" for k, v in index.items()]
    Path("src/data/atlas.json").write_text("{\n" + ",\n".join(lines) + "\n}\n")


if __name__ == "__main__":
    main(*sys.argv[1:8])
