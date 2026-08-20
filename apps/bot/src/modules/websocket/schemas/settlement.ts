import { z } from "zod";
import {
  ItemsMapSchema,
  normalizeLuaArrayLike,
} from "../../../schemas/shared/common.schema";
import { BaseMessageSchema, TradeItemSchema } from "./base";

// Durable settlement journal entry replayed off the executor filesystem.
// Lua serializes arrays as numeric-keyed dicts (and {} when empty), so every
// list needs the array-like preprocessor.
export const SettlementReplaySchema = BaseMessageSchema.extend({
  type: z.literal("settlement_replay"),
  botId: z.string(),
  state: z.enum(["pending", "settled"]),
  botTradeId: z.number(),
  userId: z.string(),
  username: z.string(),
  expectedUserItems: z
    .preprocess(normalizeLuaArrayLike, z.array(TradeItemSchema))
    .default([]),
  expectedBotItems: z
    .preprocess(normalizeLuaArrayLike, z.array(TradeItemSchema))
    .default([]),
  // The bot's quantities for this trade's items only, taken before the accept. A settled entry is
  // trusted and needs no baseline, so the bot omits it there.
  botInventoryBaseline: ItemsMapSchema.default([]),
  // What the Roblox server told the bot it actually received — only a settled entry carries it.
  receivedItems: z
    .preprocess(normalizeLuaArrayLike, z.array(TradeItemSchema))
    .optional(),
  // Emulator clock, os.time() seconds — context for a human reading an alert, never a gate.
  ts: z.number().optional(),
});

export type SettlementReplayMessage = z.infer<typeof SettlementReplaySchema>;

// A journal file that will not decode. writefile is not atomic and sUNC has no rename, so a torn
// file is possible — it may still be the only witness of an irreversible item move, so it is only
// ever escalated to a human, never deleted and never credited.
export const SettlementCorruptSchema = BaseMessageSchema.extend({
  type: z.literal("settlement_corrupt"),
  botId: z.string(),
  file: z.string(),
  reason: z.string(),
  // Recovered from the file name, so it is absent when the name itself is mangled.
  botTradeId: z.number().optional(),
});

export type SettlementCorruptMessage = z.infer<typeof SettlementCorruptSchema>;
