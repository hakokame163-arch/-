import { create } from "zustand";
import { initialFlags, normalizeFlag, type FlagName, type FlagValue } from "./flags";
import type { SaveData } from "./save";

type GameState = Omit<SaveData, "position"> & {
  setFlag: (name: FlagName, value: FlagValue) => void;
  restore: (save: SaveData | null) => void;
};

const fresh = () => ({
  version: 1 as const,
  chapter: 1,
  flags: initialFlags(),
  items: [] as string[],
  history: [] as string[],
});

/** Story state. The hero's position lives in World, which changes every frame. */
export const useGame = create<GameState>((set) => ({
  ...fresh(),
  setFlag: (name, value) => {
    const valid = normalizeFlag(name, value);
    if (valid === undefined) throw new Error(`Flag ${name} cannot be ${String(value)}`);
    set((state) => ({ flags: { ...state.flags, [name]: valid } }));
  },
  restore: (save) => {
    if (!save) return set(fresh());
    const { version, chapter, flags, items, history } = save;
    set({ version, chapter, flags, items, history });
  },
}));

export function snapshot(position: SaveData["position"]): SaveData {
  const { version, chapter, flags, items, history } = useGame.getState();
  return { version, chapter, position, flags, items, history };
}
