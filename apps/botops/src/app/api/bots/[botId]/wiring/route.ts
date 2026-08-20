import type { Bot } from "@bloxswaps/database";
import { assertAdmin } from "@botops/src/server/access";
import { clearBotWiring, setBotWiring } from "@botops/src/server/bot-wiring";
import { parseWiringRequest } from "@botops/src/server/emulators";
import { respond } from "@botops/src/server/route";
import type { BotWiring } from "@botops/src/types/emulator";

export const PATCH = (
  request: Request,
  { params }: { params: Promise<{ botId: Bot["id"] }> },
) =>
  respond(request, async (operator): Promise<BotWiring> => {
    assertAdmin(operator, "Pointing a bot at another emulator");
    const { ip, adbPort } = parseWiringRequest(await request.json());

    const { botId } = await params;
    console.info("botops bot wiring", {
      actorEmail: operator.email,
      botId,
      ip,
      adbPort,
    });
    return setBotWiring(botId, ip, adbPort);
  });

export const DELETE = (
  request: Request,
  { params }: { params: Promise<{ botId: Bot["id"] }> },
) =>
  respond(
    request,
    async (operator): Promise<Pick<Bot, "id" | "ip" | "adbPort">> => {
      assertAdmin(operator, "Unwiring a bot from its emulator");

      const { botId } = await params;
      console.info("botops bot unwire", { actorEmail: operator.email, botId });

      return clearBotWiring(botId);
    },
  );
