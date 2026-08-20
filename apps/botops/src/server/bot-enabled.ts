import type { Bot } from "@bloxswaps/database";
import { RouteError } from "./errors";
import { getPrisma } from "./prisma";

// A disabled bot is skipped by the bot service's reconnect loop, so this is how one is parked
export const setBotEnabled = async (
  botId: Bot["id"],
  enabled: Bot["enabled"],
): Promise<Pick<Bot, "id" | "enabled">> => {
  const [bot] = await getPrisma().bot.updateManyAndReturn({
    where: { id: botId },
    data: { enabled },
    select: { id: true, enabled: true },
  });
  if (!bot) throw new RouteError(`No bot ${botId} on the roster`, 404);
  return bot;
};
