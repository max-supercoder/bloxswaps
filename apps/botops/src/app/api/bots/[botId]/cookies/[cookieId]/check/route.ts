import type { Bot, BotCookie } from "@bloxswaps/database";
import { assertAdmin } from "@botops/src/server/access";
import { checkCookie } from "@botops/src/server/cookie-check";
import { readBotCookie } from "@botops/src/server/cookies";
import { respond } from "@botops/src/server/route";
import type { CookieCheck } from "@botops/src/types/cookie-check";

export const POST = (
  request: Request,
  {
    params,
  }: { params: Promise<{ botId: Bot["id"]; cookieId: BotCookie["id"] }> },
) =>
  respond(request, async (operator): Promise<CookieCheck> => {
    assertAdmin(operator, "Checking a cookie");
    const { botId, cookieId } = await params;
    const { cookie } = await readBotCookie(botId, cookieId);

    return checkCookie(botId, cookie);
  });
