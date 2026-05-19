import type { z } from "zod";
import type {
  botAllocationItemSchema,
  botAllocationSchema,
  redisAllocationResultSchema,
} from "./schemas";

export type BotAllocationItem = z.infer<typeof botAllocationItemSchema>;

export type BotAllocation = z.infer<typeof botAllocationSchema>;

export type RedisAllocationResult = z.infer<typeof redisAllocationResultSchema>;

export type SuccessfulRedisAllocationResult = Extract<
  RedisAllocationResult,
  { success: true }
>;

export type FailedRedisAllocationResult = Extract<
  RedisAllocationResult,
  { success: false }
>;

export type RedisAllocationInputItem = {
  itemDetailsId: string;
  quantity: number;
  itemDetails: { stockLimit: number };
};

export type RedisAllocationInput = {
  userId: string;
  validityMs: number;
  appItems: RedisAllocationInputItem[];
  userItems: RedisAllocationInputItem[];
};

export type BotInventorySnapshot = {
  inventory: Record<string, number>;
  inProgressApp: Record<string, number>;
  inProgressUser: Record<string, number>;
  isLive: boolean;
};

export type BotInventoriesSnapshot = Record<string, BotInventorySnapshot>;
