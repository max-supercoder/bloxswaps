import type { Bot } from "@bloxswaps/database";

// Roblox's own answer to a block call, not the bot service's memory of having tried
export interface BlockResult {
  ok: boolean;
  status: number;
  // Roblox's wording where it gave any — the reason a block was refused is never obvious otherwise
  message: string | null;
}

export interface Blocklist {
  botId: Bot["id"];
  // Straight from Roblox, so it survives a bot service restart and reflects blocks we did not make
  userIds: number[];
  readAt: number;
}
