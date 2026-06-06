import type { BotTradeSettlementInput } from "@bloxswaps/redis";
import type { Job } from "bullmq";

export type TradeSettleJobData = BotTradeSettlementInput;

export type TradeSettleJob = Job<TradeSettleJobData, void, "settle">;
