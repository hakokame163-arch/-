import { beforeEach, describe, expect, it } from "vitest";
import townJson from "../src/data/chapter1/maps/south_quarter.json";
import { pickZoom } from "../src/engine/map/renderer";
import { enter, maps, startPlace } from "../src/engine/map/atlas";
import { moodFor, parseMap, type GameMap, type Spawn } from "../src/engine/map/map";
import { isBlocked, World } from "../src/engine/map/world";
import { initialFlags, normalizeFlag, readFlag } from "../src/engine/state/flags";
import { parseSave } from "../src/engine/state/save";
import { snapshot, useGame } from "../src/engine/state/store";
import { TILE, type Rect } from "../src/engine/types";

/** Every spot the hero can walk to from here, on a grid of eighths of a tile. */
function reach(map: GameMap, start: Spawn): [number, number][] {
  const step = TILE / 8;
  const key = (x: number, y: number) => `${x},${y}`;
  const from: [number, number] = [start.at[0] * TILE, start.at[1] * TILE];
  const seen = new Set([key(...from)]);
  const queue = [from];
  for (const [x, y] of queue) {
    for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]] as const) {
      const next: [number, number] = [x + dx, y + dy];
      if (seen.has(key(...next)) || isBlocked(map, ...next)) continue;
      seen.add(key(...next));
      queue.push(next);
    }
  }
  return queue;
}

const inside = ([x, y]: readonly [number, number], [ax, ay, w, h]: Rect) =>
  x >= ax && x <= ax + w && y >= ay && y <= ay + h;

it("reports typing errors in map data", () => {
  expect(() => parseMap({ ...townJson, props: [{ prop: "huose", at: [1, 1] }] })).toThrow(/huose/);
  expect(() => parseMap({ ...townJson, ground: ["..", "."] })).toThrow(/row 1/);
  expect(() => parseMap({ ...townJson, mood: "party" })).toThrow(/party/);
  expect(() => enter("plaza", "roof")).toThrow(/roof/);
});

describe.each([...maps.values()])("map $id", (map) => {
  const spots = reach(map, Object.values(map.spawns)[0]!);

  it("has free entrances that do not lead straight out again", () => {
    for (const [name, spawn] of Object.entries(map.spawns)) {
      const at = [spawn.at[0] * TILE, spawn.at[1] * TILE] as const;
      expect(isBlocked(map, ...at), name).toBe(false);
      expect(map.exits.some((e) => inside(at, e.area)), name).toBe(false);
      expect(spots.some((s) => Math.hypot(s[0] - at[0], s[1] - at[1]) < 10), name).toBe(true);
      expect(isBlocked(map, new World(map, spawn).partner.x, new World(map, spawn).partner.y), name).toBe(false);
    }
  });

  it("lets the hero reach every way out and every resident", () => {
    for (const exit of map.exits) expect(spots.some((s) => inside(s, exit.area)), exit.to).toBe(true);
    for (const npc of map.npcs) {
      const [x, y] = [npc.at[0] * TILE, npc.at[1] * TILE];
      // The officer stays behind his desk.
      const talk = npc.character === "boss_overseer" ? 90 : 40;
      expect(spots.some((s) => Math.hypot(s[0] - x, s[1] - y) < talk), npc.character).toBe(true);
      expect(isBlocked({ ...map, solids: map.props.flatMap((p) => p.solid) }, x, y), npc.character).toBe(false);
    }
  });

  it("has a way back from every place it leads to", () => {
    for (const exit of map.exits) {
      expect(maps.get(exit.to)!.exits.some((back) => back.to === map.id), exit.to).toBe(true);
    }
  });
});

it("connects all places from the start", () => {
  const seen = new Set([startPlace().map.id]);
  for (const id of seen) for (const exit of maps.get(id)!.exits) seen.add(exit.to);
  expect([...seen].sort()).toEqual([...maps.keys()].sort());
});

describe("walking", () => {
  const { map: town, at } = startPlace();

  it("goes from the street into the plaza", () => {
    const world = new World(town, at);
    for (let i = 0; i < 2000 && !world.exit(initialFlags()); i++) world.update({ x: 0, y: -1 }, 1 / 60);
    expect(world.exit(initialFlags())).toMatchObject({ to: "plaza", spawn: "south" });
  });

  it("opens a door only for someone facing it", () => {
    const world = new World(town, town.spawns.door_smithy_interior!);
    for (let i = 0; i < 60; i++) world.update({ x: 0, y: -1 }, 1 / 60);
    expect(world.exit(initialFlags())?.to).toBe("smithy_interior");
    world.hero.facing = "left";
    expect(world.exit(initialFlags())).toBeUndefined();
  });

  it("stops at walls even after a long pause", () => {
    const world = new World(town, at);
    for (let i = 0; i < 200; i++) world.update({ x: 0, y: 1 }, 0.25);
    expect(world.hero.y).toBeLessThan(22 * TILE);
    expect(world.hero.moving).toBe(false);
  });

  it("brings the partner along without getting stuck", () => {
    const world = new World(town, at);
    const route = [[0, -1, 3], [-1, 0, 6], [1, 0, 9], [0, 1, 2], [-0.7, -0.7, 3]] as const;
    for (const [x, y, seconds] of route) {
      for (let t = 0; t < seconds * 60; t++) {
        world.update({ x, y }, 1 / 60);
        expect(isBlocked(town, world.partner.x, world.partner.y)).toBe(false);
      }
    }
    for (let t = 0; t < 120; t++) world.update({ x: 0, y: 0 }, 1 / 60);
    expect(Math.hypot(world.hero.x - world.partner.x, world.hero.y - world.partner.y)).toBeLessThan(70);
    expect(world.partner.moving).toBe(false);
  });
});

describe("flags and save", () => {
  beforeEach(() => useGame.getState().restore(null));

  it("keeps values in range and refuses unknown ones", () => {
    expect(normalizeFlag("partner_trust", 140)).toBe(100);
    expect(normalizeFlag("chapter1_boss_fate", "forgive")).toBeUndefined();
    expect(() => useGame.getState().setFlag("chapter1_boss_fate", "forgive")).toThrow();
  });

  it("brightens the town as residents are rescued", () => {
    const { map: town } = startPlace();
    const dark = moodFor(town, initialFlags()).alpha;
    useGame.getState().setFlag("rescue_farmer", "taught");
    useGame.getState().setFlag("rescue_miner", "given");
    useGame.getState().setFlag("rescue_injured", "taught");
    const { flags } = useGame.getState();
    expect(readFlag(flags, "rescued_count")).toBe(3);
    expect(moodFor(town, flags).alpha).toBeLessThan(dark);
  });

  it("restores what was saved", () => {
    useGame.getState().setFlag("chapter1_boss_fate", "spare");
    const save = snapshot({ map: "plaza", at: [17, 12], facing: "left" });
    expect(parseSave(JSON.stringify(save))).toEqual(save);
  });

  it("survives broken and older saves", () => {
    expect(parseSave("{oops")).toBeNull();
    expect(parseSave('{"version":9}')).toBeNull();
    const old = { ...snapshot({ map: "plaza", at: [1, 1], facing: "up" }), flags: { partner_trust: 70, gone: 1 } };
    expect(parseSave(JSON.stringify(old))?.flags).toEqual({ ...initialFlags(), partner_trust: 70 });
  });
});

it("zooms by whole pixels on common screens", () => {
  expect(pickZoom(1280, 720)).toBe(2);
  expect(pickZoom(390 * 3, 844 * 3)).toBe(3);
  expect(pickZoom(320, 480)).toBe(1);
});
