import { assertAdmin } from "@botops/src/server/access";
import {
  createBot,
  parseCreateBotRequest,
} from "@botops/src/server/bot-creation";
import { respond } from "@botops/src/server/route";
import type { CreateBotResult } from "@botops/src/types/bot-creation";

export const POST = (request: Request) =>
  respond(request, async (operator): Promise<CreateBotResult> => {
    assertAdmin(operator, "Creating a bot");
    const body = parseCreateBotRequest(await request.json());

    console.info("botops bot create", {
      actorEmail: operator.email,
      ip: body.ip,
      adbPort: body.adbPort,
      // The cookie is a credential — only its presence belongs in a log line
      cookiePresent: Boolean(body.cookie),
    });

    return createBot(body);
  });
