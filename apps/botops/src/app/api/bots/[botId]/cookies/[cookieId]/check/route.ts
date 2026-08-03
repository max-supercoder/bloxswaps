import type { Bot, BotCookie } from "@bloxswaps/database";
import { assertAdmin } from "@botops/src/server/access";
import { checkCookie } from "@botops/src/server/cookie-check";
import { readBotCookies } from "@botops/src/server/cookies";
import { RouteError } from "@botops/src/server/errors";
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

    // Read the value here rather than take it from the body — the browser never has to send it back
    const row = (await readBotCookies(botId)).find(
      (entry) => entry.id === cookieId,
    );
    if (!row)
      throw new RouteError(`No cookie ${cookieId} on bot ${botId}`, 404);

    return checkCookie(botId, row.cookie);
  });
