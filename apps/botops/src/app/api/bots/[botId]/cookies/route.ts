import type { Bot, BotCookie } from "@bloxswaps/database";
import { assertAdmin } from "@botops/src/server/access";
import { addBotCookie, readBotCookies } from "@botops/src/server/cookies";
import { RouteError } from "@botops/src/server/errors";
import { respond } from "@botops/src/server/route";

type Params = { params: Promise<{ botId: Bot["id"] }> };

export const GET = (request: Request, { params }: Params) =>
  respond(request, async (operator): Promise<BotCookie[]> => {
    assertAdmin(operator, "Reading a bot's cookies");
    return readBotCookies((await params).botId);
  });

export const POST = (request: Request, { params }: Params) =>
  respond(request, async (operator): Promise<BotCookie> => {
    assertAdmin(operator, "Adding a cookie");
    const { cookie } = (await request.json()) as { cookie?: unknown };
    if (typeof cookie !== "string" || cookie.trim().length === 0) {
      throw new RouteError("A cookie value is required", 400);
    }
    return addBotCookie((await params).botId, cookie.trim());
  });
