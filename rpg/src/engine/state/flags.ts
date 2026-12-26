import { z } from "zod";
import raw from "../../data/flags.json";

const Definition = z.discriminatedUnion("type", [
  z.object({ type: z.literal("number"), initial: z.number(), min: z.number(), max: z.number() }),
  z.object({ type: z.literal("choice"), initial: z.string().nullable(), values: z.array(z.string()) }),
]);
const definitions: Record<string, z.infer<typeof Definition>> = z.record(z.string(), Definition).parse(raw);

export type FlagName = keyof typeof raw;
export type FlagValue = number | string | null;
export type Flags = Record<FlagName, FlagValue>;

export const initialFlags = (): Flags =>
  Object.fromEntries(Object.entries(definitions).map(([name, d]) => [name, d.initial])) as Flags;

/** The stored form of a value, or undefined when the flag cannot hold it. */
export function normalizeFlag(name: string, value: unknown): FlagValue | undefined {
  const d = definitions[name];
  if (!d) return undefined;
  if (d.type === "number") {
    return typeof value === "number" && Number.isFinite(value)
      ? Math.min(d.max, Math.max(d.min, value))
      : undefined;
  }
  return value === null || (typeof value === "string" && d.values.includes(value)) ? value : undefined;
}

/** Reads a flag, including values that are computed and never saved. */
export function readFlag(flags: Flags, name: string): FlagValue {
  if (name === "rescued_count") {
    return Object.entries(flags).filter(([key, value]) => key.startsWith("rescue_") && value !== null).length;
  }
  if (!(name in flags)) throw new Error(`Unknown flag: ${name}`);
  return flags[name as FlagName];
}

export const Condition = z.object({
  flag: z.string(),
  gte: z.number().optional(),
  lte: z.number().optional(),
  is: z.union([z.string(), z.number(), z.null()]).optional(),
});
export type Condition = z.infer<typeof Condition>;

export function check(condition: Condition | undefined, flags: Flags): boolean {
  if (!condition) return true;
  const value = readFlag(flags, condition.flag);
  if (condition.gte !== undefined && !(typeof value === "number" && value >= condition.gte)) return false;
  if (condition.lte !== undefined && !(typeof value === "number" && value <= condition.lte)) return false;
  return condition.is === undefined || value === condition.is;
}
