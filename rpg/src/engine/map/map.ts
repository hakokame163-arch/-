import { z } from "zod";
import propsJson from "../../data/props.json";
import { catalog, character } from "../assets/catalog";
import { check, Condition, type Flags } from "../state/flags";
import { TILE, type Rect } from "../types";

const Pair = z.tuple([z.number(), z.number()]);
const Facing = z.enum(["down", "up", "left", "right"]);

/** All measures are in tiles. */
const Prop = z.object({
  size: Pair,
  parts: z.array(z.tuple([z.string(), z.number(), z.number()])).min(1),
  solid: z.array(z.tuple([z.number(), z.number(), z.number(), z.number()])),
  base: z.number().optional(), // where it touches the ground, for drawing order
  flat: z.boolean().default(false), // painted on the ground, always under characters
});
const props = z.record(z.string(), Prop).parse(propsJson);

const MapFile = z.object({
  id: z.string(),
  name: z.string(),
  legend: z.record(z.string().length(1), z.string()),
  ground: z.array(z.string()).min(1),
  props: z.array(z.object({ prop: z.string(), at: Pair })),
  npcs: z.array(
    z.object({ character: z.string(), at: Pair, facing: Facing.default("down"), action: z.string().optional() }),
  ),
  spawns: z.record(z.string(), z.object({ at: Pair, facing: Facing })),
  lights: z.array(z.object({ at: Pair, radius: z.number(), color: z.string() })),
  moods: z.array(z.object({ when: Condition.optional(), overlay: z.string(), alpha: z.number().min(0).max(1) })).min(1),
});

export type GameMap = ReturnType<typeof parseMap>;

/** Checks a map file completely, so that a typing error is reported at start and not mid-game. */
export function parseMap(json: unknown) {
  const file = MapFile.parse(json);
  const columns = file.ground[0]!.length;
  file.ground.forEach((row, y) => {
    if (row.length !== columns) throw new Error(`${file.id}: ground row ${y} has ${row.length} tiles, not ${columns}`);
    for (const mark of row) {
      if (!catalog.ground.order.includes(file.legend[mark] ?? "")) throw new Error(`${file.id}: unknown ground "${mark}"`);
    }
  });
  const placed = file.props.map(({ prop, at: [x, y] }) => {
    const def = props[prop];
    if (!def) throw new Error(`${file.id}: unknown prop "${prop}"`);
    return {
      prop,
      flat: def.flat,
      base: (y + (def.base ?? def.size[1])) * TILE,
      parts: def.parts.map(([tile, dx, dy]) => {
        const art = catalog.tiles[tile];
        if (!art) throw new Error(`${prop}: unknown tile "${tile}"`);
        return { tile, x: Math.round((x + dx) * TILE), y: Math.round((y + dy) * TILE) };
      }),
      solid: def.solid.map(([sx, sy, w, h]): Rect => [(x + sx) * TILE, (y + sy) * TILE, w * TILE, h * TILE]),
    };
  });
  for (const npc of file.npcs) {
    if (npc.action !== undefined && !(npc.action in character(npc.character).actions)) {
      throw new Error(`${npc.character}: unknown action "${npc.action}"`);
    }
  }
  if (!file.spawns.start) throw new Error(`${file.id}: no "start" spawn`);
  return {
    ...file,
    start: file.spawns.start,
    width: columns * TILE,
    height: file.ground.length * TILE,
    props: placed,
    solids: [
      ...placed.flatMap((p) => p.solid),
      ...file.npcs.map((n): Rect => [n.at[0] * TILE - 13, n.at[1] * TILE - 12, 26, 14]),
    ],
  };
}

export const moodFor = (map: GameMap, flags: Flags) =>
  map.moods.find((m) => check(m.when, flags)) ?? map.moods[map.moods.length - 1]!;
