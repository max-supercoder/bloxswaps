import { TradeStatus } from "@bloxswaps/database";
import { z } from "zod";

export const TradeCompleteSchema = z.object({
  id: z.string(),
  status: z.nativeEnum(TradeStatus),
  userId: z.string(),
  reason: z.string().optional(),
});
