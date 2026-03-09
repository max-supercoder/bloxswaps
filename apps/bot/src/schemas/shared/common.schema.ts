import { ItemRarity } from "@bloxswaps/database";
import { z } from "zod";

const NUMERIC_KEY_PATTERN = /^\d+$/;
const INTEGER_EPSILON = 1e-9;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

type InventoryEntryLike = {
  inGameName?: unknown;
  quantity: number;
  type: string;
};

const isInventoryEntryLike = (value: unknown): value is InventoryEntryLike => {
  if (!isRecord(value)) return false;
  return typeof value.quantity === "number" && typeof value.type === "string";
};

export function normalizeLuaArrayLike(value: unknown): unknown {
  if (!isRecord(value)) return value;

  const entries = Object.entries(value);
  if (entries.length === 0) return [];
  if (!entries.every(([key]) => NUMERIC_KEY_PATTERN.test(key))) return value;

  return entries
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([, entry]) => entry);
}

export function normalizeInventoryQuantity(value: unknown): unknown {
  if (typeof value !== "number" || !Number.isFinite(value)) return value;
  if (Number.isInteger(value)) return value;

  const rounded = Math.round(value);
  if (Math.abs(value - rounded) < INTEGER_EPSILON) return rounded;
  if (value >= 0) return Math.floor(value);
  return value;
}

function normalizeInventoryItems(value: unknown): unknown {
  const normalizedArrayLike = normalizeLuaArrayLike(value);
  if (normalizedArrayLike !== value) return normalizedArrayLike;
  if (!isRecord(value)) return value;

  const entries = Object.entries(value);
  const isInventoryDictionary =
    entries.length > 0 &&
    entries.every(([, entry]) => isInventoryEntryLike(entry));

  if (!isInventoryDictionary) return value;

  return (entries as Array<[string, InventoryEntryLike]>).map(
    ([inGameName, entry]) => ({
      inGameName:
        typeof entry.inGameName === "string" ? entry.inGameName : inGameName,
      quantity: entry.quantity,
      type: entry.type,
    }),
  );
}

export const ItemDetailsSchema = z.object({
  inGameName: z.string(),
  displayName: z.string(),
  rarity: z.nativeEnum(ItemRarity),
  type: z.string(),
  assetId: z.string(),
  year: z.number().int().optional(),
  chroma: z.boolean(),
  image: z.string(),
});

const ItemSchema = z.object({
  quantity: z.preprocess(normalizeInventoryQuantity, z.number().int().min(0)),
  type: z.string(),
  inGameName: z.string(),
});

export const ItemsMapSchema = z.preprocess(
  normalizeInventoryItems,
  z.array(ItemSchema),
);
