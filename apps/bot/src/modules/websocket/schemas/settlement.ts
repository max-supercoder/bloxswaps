import type { BotTrade, BotTransfer } from "@bloxswaps/database";
import { z } from "zod";
import {
  ItemsMapSchema,
  normalizeLuaArrayLike,
} from "../../../schemas/shared/common.schema";
import { BaseMessageSchema, TradeItemSchema } from "./base";

// What a journal entry is a witness for. BotTrade and BotTransfer ids are both autoincrement ints,
// so the two live in separate file namespaces on the device and every read has to say which it is.
// Absent means "trade": entries written before transfers existed are still on disk.
export const SettlementKindSchema = z
  .enum(["trade", "transfer"])
  .default("trade");

export type SettlementEntryRef =
  | { kind: "trade"; botTradeId: BotTrade["id"] }
  | { kind: "transfer"; transferId: BotTransfer["id"] };

// Durable settlement journal entry replayed off the executor filesystem.
// Lua serializes arrays as numeric-keyed dicts (and {} when empty), so every
// list needs the array-like preprocessor.
export const SettlementReplaySchema = BaseMessageSchema.extend({
  type: z.literal("settlement_replay"),
  botId: z.string(),
  kind: SettlementKindSchema,
  state: z.enum(["pending", "settled"]),
  // Exactly one of these is set, decided by `kind`. Not refined here: the message rides a
  // discriminated union on `type`, which only accepts plain objects — the handler guards instead.
  botTradeId: z.number().optional(),
  transferId: z.number().optional(),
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
  kind: SettlementKindSchema,
  file: z.string(),
  reason: z.string(),
  // Recovered from the file name, so they are absent when the name itself is mangled.
  botTradeId: z.number().optional(),
  transferId: z.number().optional(),
});

export type SettlementCorruptMessage = z.infer<typeof SettlementCorruptSchema>;
