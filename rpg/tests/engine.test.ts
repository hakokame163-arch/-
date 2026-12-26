import { beforeEach, describe, expect, it } from "vitest";
import townJson from "../src/data/chapter1/maps/lower_town.json";
import { pickZoom } from "../src/engine/map/renderer";
import { moodFor, parseMap } from "../src/engine/map/map";
import { isBlocked, World } from "../src/engine/map/world";
import { initialFlags, normalizeFlag, readFlag } from "../src/engine/state/flags";
import { parseSave } from "../src/engine/state/save";
import { snapshot, useGame } from "../src/engine/state/store";
import { TILE } from "../src/engine/types";

const town = parseMap(townJson);

describe("map", () => {
  it("reports typing errors in map data", () => {
    expect(() => parseMap({ ...townJson, props: [{ prop: "huose", at: [1, 1] }] })).toThrow(/huose/);
    expect(() => parseMap({ ...townJson, ground: ["..", "."] })).toThrow(/row 1/);
  });

  it("lets the hero reach every resident, the gate, the bureau and the mine", () => {
    const step = 12;
    const key = (x: number, y: number) => `${x},${y}`;
    const from: [number, number] = [town.start.at[0] * TILE, town.start.at[1] * TILE];
    const seen = new Set([key(...from)]);
    const queue = [from];
    for (const [x, y] of queue) {
      for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]] as const) {
        const next: [number, number] = [x + dx, y + dy];
        if (seen.has(key(...next)) || isBlocked(town, ...next)) continue;
        seen.add(key(...next));
        queue.push(next);
      }
    }
    const near = ([x, y]: readonly [number, number]) =>
      queue.some(([qx, qy]) => Math.hypot(qx - x * TILE, qy - y * TILE) < 40);
    for (const npc of town.npcs) expect(near(npc.at), npc.character).toBe(true);
    for (const door of [[17, 2.4], [23, 2.4], [29, 2.4]] as const) expect(near(door), String(door)).toBe(true);
  });

  it("does not place residents inside obstacles", () => {
    const solids = town.props.flatMap((p) => p.solid);
    for (const npc of town.npcs) {
      expect(isBlocked({ ...town, solids }, npc.at[0] * TILE, npc.at[1] * TILE), npc.character).toBe(false);
    }
  });
});

describe("walking", () => {
  it("stops at walls even after a long pause", () => {
    const world = new World(town);
    for (let i = 0; i < 200; i++) world.update({ x: 0, y: -1 }, 0.25);
    expect(world.hero.y).toBeGreaterThan(2 * TILE);
    expect(world.hero.moving).toBe(false);
    expect(isBlocked(town, world.hero.x, world.hero.y)).toBe(false);
  });

  it("brings the partner along without getting stuck", () => {
    const world = new World(town);
    const route = [[0, -1, 9], [-1, 0, 6], [1, 0, 9], [0, 1, 2], [-0.7, -0.7, 3]] as const;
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

  it("starts at the entrance when the saved place is blocked", () => {
    const world = new World(town, { at: [6, 5], facing: "left" });
    expect(world.position().at).toEqual(town.start.at);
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
    const save = snapshot({ map: "lower_town", at: [17, 12], facing: "left" });
    expect(parseSave(JSON.stringify(save))).toEqual(save);
  });

  it("survives broken and older saves", () => {
    expect(parseSave("{oops")).toBeNull();
    expect(parseSave('{"version":9}')).toBeNull();
    const old = { ...snapshot({ map: "lower_town", at: [1, 1], facing: "up" }), flags: { partner_trust: 70, gone: 1 } };
    expect(parseSave(JSON.stringify(old))?.flags).toEqual({ ...initialFlags(), partner_trust: 70 });
  });
});

it("zooms by whole pixels on common screens", () => {
  expect(pickZoom(1280, 720)).toBe(2);
  expect(pickZoom(390 * 3, 844 * 3)).toBe(3);
  expect(pickZoom(320, 480)).toBe(1);
});
