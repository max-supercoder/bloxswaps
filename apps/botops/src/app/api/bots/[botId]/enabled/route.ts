import type { Bot } from "@bloxswaps/database";
import { assertAdmin } from "@botops/src/server/access";
import { setBotEnabled } from "@botops/src/server/bot-enabled";
import { RouteError } from "@botops/src/server/errors";
import { respond } from "@botops/src/server/route";

export const PATCH = (
  request: Request,
  { params }: { params: Promise<{ botId: Bot["id"] }> },
) =>
  respond(request, async (operator) => {
    assertAdmin(operator, "Enabling or disabling a bot");
    const { enabled } = (await request.json()) as { enabled?: unknown };
    if (typeof enabled !== "boolean") {
      throw new RouteError("enabled must be true or false", 400);
    }

    const { botId } = await params;
    console.info("botops bot enabled", {
      actorEmail: operator.email,
      botId,
      enabled,
    });
    return setBotEnabled(botId, enabled);
  });
