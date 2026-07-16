import { z } from "zod";

export const botLobbyMessageSchema = z.object({
  botId: z.string().min(1),
  playerCount: z.number().int().min(0),
});

export type BotLobbyMessage = z.infer<typeof botLobbyMessageSchema>;
