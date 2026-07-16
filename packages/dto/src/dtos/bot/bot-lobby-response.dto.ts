import type { Bot } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class BotLobbyResponseDto {
  @Expose()
  botId: Bot["id"];

  // Wire-only occupancy count sourced from Redis — no Prisma column exists
  @Expose()
  playerCount: number;
}
