import { z } from "zod";
import { initialFlags, normalizeFlag, type FlagName, type Flags } from "./flags";

const KEY = "lower-world-rpg/save";

const SaveFile = z.object({
  version: z.literal(1),
  chapter: z.number().int().positive(),
  position: z.object({
    map: z.string(),
    at: z.tuple([z.number(), z.number()]),
    facing: z.enum(["down", "up", "left", "right"]),
  }),
  flags: z.record(z.string(), z.unknown()),
  items: z.array(z.string()),
  history: z.array(z.string()),
});

export type SaveData = Omit<z.infer<typeof SaveFile>, "flags"> & { flags: Flags };

export function parseSave(text: string): SaveData | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  const result = SaveFile.safeParse(json);
  if (!result.success) return null;
  // Flags added in later versions start at their initial value.
  const flags = initialFlags();
  for (const [name, value] of Object.entries(result.data.flags)) {
    const valid = normalizeFlag(name, value);
    if (valid !== undefined) flags[name as FlagName] = valid;
  }
  return { ...result.data, flags };
}

export function loadSave(): SaveData | null {
  try {
    const text = localStorage.getItem(KEY);
    return text === null ? null : parseSave(text);
  } catch {
    return null; // storage can be blocked, for example in private windows
  }
}

/** False when the browser refuses to store data. */
export function writeSave(data: SaveData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
