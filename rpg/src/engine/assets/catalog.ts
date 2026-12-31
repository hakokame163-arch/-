import { z } from "zod";
import raw from "../../data/assets.json";
import atlasJson from "../../data/atlas.json";

const Pair = z.tuple([z.number(), z.number()]);
const Src = z.string().nullable(); // null: draw the placeholder
const Walk = z.object({
  down: z.array(z.number()).min(1),
  up: z.array(z.number()).min(1),
  left: z.array(z.number()).min(1),
  right: z.array(z.number()).min(1),
});

export const catalog = z
  .object({
    characterSheet: z.object({
      frame: Pair,
      foot: Pair,
      rows: z.object({
        down: z.number(), up: z.number(), left: z.number(), right: z.number(), action: z.number(),
      }),
      walk: Walk,
    }),
    characters: z.record(
      z.string(),
      z.object({
        src: Src,
        placeholder: z.string().optional(),
        walk: Walk.partial().optional(),
        actions: z.record(z.string(), z.number()),
      }),
    ),
    tilesets: z.record(z.string(), z.object({ src: Src, cell: z.number() })),
    tiles: z.record(z.string(), z.object({ sheet: z.string(), cell: Pair })),
    /** Seamless square textures: where each one starts in its picture and how large it is. */
    ground: z.record(z.string(), z.object({ src: Src, at: Pair, size: z.number(), color: z.string() })),
  })
  .parse(raw);

export type Art = { src: string | null; rect: readonly [number, number, number, number] };

/** Whole pictures such as buildings and furniture, written by tools/import_scenery.py. */
const atlas = z
  .record(z.string(), z.object({ src: z.string(), rect: z.tuple([z.number(), z.number(), z.number(), z.number()]) }))
  .parse(atlasJson);

/** Finds a picture or a tile by name. */
export function findArt(name: string): Art | undefined {
  if (atlas[name]) return atlas[name];
  const tile = catalog.tiles[name];
  const sheet = tile && catalog.tilesets[tile.sheet];
  return sheet && { src: sheet.src, rect: [tile.cell[0] * sheet.cell, tile.cell[1] * sheet.cell, sheet.cell, sheet.cell] };
}

export const atlasSources = [...new Set(Object.values(atlas).map((a) => a.src))];

export function character(id: string) {
  const found = catalog.characters[id];
  if (!found) throw new Error(`Unknown character: ${id}`);
  return found;
}
