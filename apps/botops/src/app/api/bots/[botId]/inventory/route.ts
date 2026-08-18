import type { Bot } from "@bloxswaps/database";
import { assertAdmin } from "@botops/src/server/access";
import { readBotInventory } from "@botops/src/server/bot-inventory";
import { respond } from "@botops/src/server/route";
import type { BotInventory } from "@botops/src/types/bot-inventory";

export const GET = (
  request: Request,
  { params }: { params: Promise<{ botId: Bot["id"] }> },
) =>
  respond(request, async (operator): Promise<BotInventory> => {
    assertAdmin(operator, "Reading a bot's inventory");
    const { botId } = await params;

    return readBotInventory(botId);
  });
