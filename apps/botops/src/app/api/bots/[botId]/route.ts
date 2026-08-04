import type { Bot } from "@bloxswaps/database";
import { readBotState } from "@botops/src/server/fleet";
import { respond } from "@botops/src/server/route";
import type { BotDetailPayload } from "@botops/src/types/api-payload";

export const GET = (
  request: Request,
  { params }: { params: Promise<{ botId: Bot["id"] }> },
) =>
  respond(request, async (): Promise<BotDetailPayload> => {
    const { botId } = await params;
    return { bot: await readBotState(botId) };
  });
