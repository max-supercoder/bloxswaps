import { z } from "zod";

// A delta notification, not the delta itself: the redis hash bot:state:<botId> is the only source of
// a snapshot, and the subscriber reads it. Inlining fields would put a second copy of the same
// reading on the wire, free to disagree with the hash — and pub/sub has no replay, so a subscriber
// that missed a message has to re-read the hash regardless. botId is all it needs to know which one.
export const botStateMessageSchema = z.object({
  botId: z.string().min(1),
});

export type BotStateMessage = z.infer<typeof botStateMessageSchema>;
