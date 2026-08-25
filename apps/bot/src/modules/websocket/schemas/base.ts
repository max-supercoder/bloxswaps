import { z } from "zod";
import {
  ItemsMapSchema,
  normalizeInventoryQuantity,
  normalizeLuaArrayLike,
} from "../../../schemas/shared/common.schema";

// Base message schema that all messages must have
export const BaseMessageSchema = z.object({
  type: z.string(),
  botId: z.string(),
  messageId: z.string().optional(),
  timestamp: z.number().optional(),
});

const InventoryDebugEntrySchema = z.object({
  name: z.string(),
  section: z.string(),
  quantity: z.preprocess(
    normalizeInventoryQuantity,
    z.number().int().positive(),
  ),
});

const InventoryDebugSchema = z.object({
  rawItems: z
    .preprocess(normalizeLuaArrayLike, z.array(InventoryDebugEntrySchema))
    .default([]),
  droppedUnknownType: z
    .preprocess(normalizeLuaArrayLike, z.array(InventoryDebugEntrySchema))
    .default([]),
});

// GameData schema that matches the actual Lua data format
export const GameDataSchema = z.object({
  userInventory: ItemsMapSchema.optional(), // Record<string, number> from Lua
  botInventory: ItemsMapSchema.optional(), // Record<string, number> from Lua
  botInventoryDebug: InventoryDebugSchema.optional(),
});

export type GameData = z.infer<typeof GameDataSchema>;

export const TradeItemSchema = z.object({
  name: z.string(),
  quantity: z.number(),
  category: z.string(),
  // What the item is called on screen. The Lua never needs it — it addresses
  // items by in-game name — but a screen-reading bot has only the card, and the
  // two names differ for most of the catalogue (Rainbow_K reads "Rainbow").
  displayName: z.string().optional(),
  // The grid is ordered by rarity tier and then alphabetically, so rarity is
  // what lets a screen-reading bot walk it in one pass, skip whole rows on
  // plate colour alone, and stop once it is past the band it wants.
  rarity: z.string().optional(),
  // A chroma card is the base item plus a rainbow chip, and its display name is
  // usually the base item's. Without this the agent can only sniff the word
  // "chroma" out of the name, which most chroma items do not contain - so it
  // would match the base card and give away the wrong item.
  chroma: z.boolean().optional(),
  // 575 of 1080 items share a display name, and 388 of those share name AND
  // rarity AND chroma, differing only in artwork. None of those three fields can
  // say which item a leg means; only the id can.
  itemDetailsId: z.string().optional(),
  // The catalogue render. 388 items share display name AND rarity AND chroma and
  // differ only in artwork, and type is not printed on the card, so for those
  // the picture is the only thing that can tell them apart.
  image: z.string().optional(),
  // Catalogue items this one is indistinguishable from on screen. Sent so the
  // bot can prove the slot holds THIS item rather than a lookalike: measured
  // live, a leg for Stickers_G_2025 (Gun) settled with Summer_Stickers_K_2023
  // (Knife) because the text matched and nothing checked the picture.
  lookalikes: z
    .array(z.object({ itemDetailsId: z.string(), image: z.string() }))
    .optional(),
});

export type TradeItem = z.infer<typeof TradeItemSchema>;
