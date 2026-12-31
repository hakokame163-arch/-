import { parseMap, type GameMap, type Spawn } from "./map";

/** Every map file is picked up from its folder; adding a place needs no code. */
const files = import.meta.glob<{ default: unknown }>("../../data/chapter*/maps/*.json", { eager: true });

export const maps: ReadonlyMap<string, GameMap> = new Map(
  Object.values(files).map((file) => {
    const map = parseMap(file.default);
    return [map.id, map];
  }),
);

export type Place = { map: GameMap; at: Spawn };

/** The map and the spot of a named entrance. */
export function enter(id: string, spawn: string): Place {
  const map = maps.get(id);
  const at = map?.spawns[spawn];
  if (!map || !at) throw new Error(`No entrance "${spawn}" in map "${id}"`);
  return { map, at };
}

export const startPlace = () => enter("south_quarter", "start");

for (const map of maps.values()) for (const exit of map.exits) enter(exit.to, exit.spawn);
