import { z } from "zod";

// A delta notification, not the delta: pub/sub has no replay, so the subscriber re-reads the hash anyway
export const botStateMessageSchema = z.object({
  botId: z.string().min(1),
});

export type BotStateMessage = z.infer<typeof botStateMessageSchema>;
