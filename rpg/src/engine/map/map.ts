import { z } from "zod";
import moodsJson from "../../data/moods.json";
import propsJson from "../../data/props.json";
import { catalog, character, findArt } from "../assets/catalog";
import { check, Condition, type Flags } from "../state/flags";
import { TILE, type Facing, type Rect } from "../types";

const Pair = z.tuple([z.number(), z.number()]);
const Box = z.tuple([z.number(), z.number(), z.number(), z.number()]);
const FacingName = z.enum(["down", "up", "left", "right"]);

/** All measures are in tiles. */
const common = {
  solid: z.array(Box),
  base: z.number().optional(), // where it touches the ground, for drawing order
  flat: z.boolean().default(false), // painted on the ground, always under characters
};
const Prop = z.union([
  /** Built from tiles. Placed by its top left corner. */
  z.strictObject({ size: Pair, parts: z.array(z.tuple([z.string(), z.number(), z.number()])).min(1), ...common }),
  /** One whole picture. Placed by the middle of its bottom edge, from which everything is measured. */
  z.strictObject({ picture: z.string(), door: Pair.optional(), ...common }),
]);
const props = z.record(z.string(), Prop).parse(propsJson);

const Mood = z.object({ when: Condition.optional(), overlay: z.string(), alpha: z.number().min(0).max(1) });
export type Mood = z.infer<typeof Mood>;
const moods = z.record(z.string(), z.array(Mood).min(1)).parse(moodsJson);

const Target = { to: z.string(), spawn: z.string(), when: Condition.optional() };

const MapFile = z.strictObject({
  id: z.string(),
  name: z.string(),
  mood: z.string(),
  legend: z.record(z.string().length(1), z.string()), // "void" is empty darkness nobody can enter
  ground: z.array(z.string()).min(1),
  props: z.array(z.strictObject({ prop: z.string(), at: Pair, door: z.strictObject(Target).optional() })),
  npcs: z.array(
    z.strictObject({ character: z.string(), at: Pair, facing: FacingName.default("down"), action: z.string().optional() }),
  ),
  spawns: z.record(z.string(), z.strictObject({ at: Pair, facing: FacingName })),
  exits: z.array(z.strictObject({ area: Box, ...Target })),
  lights: z.array(z.strictObject({ at: Pair, radius: z.number(), color: z.string() })),
});

export type Spawn = { at: readonly [number, number]; facing: Facing };
/** Walking into the area leads to another map. A door only opens for someone facing it. */
export type Exit = { area: Rect; to: string; spawn: string; when?: Condition; facing?: Facing };
export type GameMap = ReturnType<typeof parseMap>;

const scale = ([x, y, w, h]: Rect, dx = 0, dy = 0): Rect => [(x + dx) * TILE, (y + dy) * TILE, w * TILE, h * TILE];

/** Checks a map file completely, so that a typing error is reported at start and not mid-game. */
export function parseMap(json: unknown) {
  const file = MapFile.parse(json);
  const columns = file.ground[0]!.length;
  const solids: Rect[] = [];
  file.ground.forEach((row, y) => {
    if (row.length !== columns) throw new Error(`${file.id}: ground row ${y} has ${row.length} tiles, not ${columns}`);
    [...row].forEach((mark, x) => {
      const kind = file.legend[mark];
      if (kind === "void") solids.push(scale([x, y, 1, 1]));
      else if (!kind || !catalog.ground[kind]) throw new Error(`${file.id}: unknown ground "${mark}"`);
    });
  });
  const mood = moods[file.mood];
  if (!mood) throw new Error(`${file.id}: unknown mood "${file.mood}"`);

  const spawns: Record<string, Spawn> = { ...file.spawns };
  const exits: Exit[] = file.exits.map((exit) => ({ ...exit, area: scale(exit.area) }));
  const placed = file.props.map(({ prop, at: [x, y], door }) => {
    const def = props[prop];
    if (!def) throw new Error(`${file.id}: unknown prop "${prop}"`);
    const part = (name: string, dx: number, dy: number, centred: boolean) => {
      const art = findArt(name);
      if (!art) throw new Error(`${prop}: unknown picture "${name}"`);
      const [left, top] = centred ? [art.rect[2] / 2, art.rect[3]] : [0, 0];
      return { name, art, x: Math.round((x + dx) * TILE - left), y: Math.round((y + dy) * TILE - top) };
    };
    if (door) {
      if (!("picture" in def) || !def.door) throw new Error(`${file.id}: "${prop}" has no door`);
      const [dx, dy] = [x + def.door[0], y + def.door[1]];
      exits.push({ ...door, area: scale([dx - 0.5, dy, 1, 0.36]), facing: "up" });
      spawns[`door_${door.to}`] = { at: [dx, dy + 0.8], facing: "down" };
    }
    return {
      prop,
      flat: def.flat,
      base: (y + (def.base ?? ("size" in def ? def.size[1] : 0))) * TILE,
      parts: "picture" in def
        ? [part(def.picture, 0, 0, true)]
        : def.parts.map(([tile, dx, dy]) => part(tile, dx, dy, false)),
      solid: def.solid.map((box) => scale(box, x, y)),
    };
  });
  for (const npc of file.npcs) {
    if (npc.action !== undefined && !(npc.action in character(npc.character).actions)) {
      throw new Error(`${npc.character}: unknown action "${npc.action}"`);
    }
  }
  const { id, name, legend, ground, npcs, lights } = file;
  return {
    id,
    name,
    legend,
    ground,
    npcs,
    lights,
    mood,
    spawns,
    exits,
    props: placed,
    width: columns * TILE,
    height: ground.length * TILE,
    solids: [
      ...solids,
      ...placed.flatMap((p) => p.solid),
      ...npcs.map((n): Rect => [n.at[0] * TILE - 13, n.at[1] * TILE - 12, 26, 14]),
    ],
  };
}

export const moodFor = (map: GameMap, flags: Flags) =>
  map.mood.find((m) => check(m.when, flags)) ?? map.mood[map.mood.length - 1]!;
