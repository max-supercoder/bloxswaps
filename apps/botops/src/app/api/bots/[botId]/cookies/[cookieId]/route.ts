import type { BotCookie } from "@bloxswaps/database";
import { assertAdmin } from "@botops/src/server/access";
import { deleteBotCookie, updateBotCookie } from "@botops/src/server/cookies";
import { RouteError } from "@botops/src/server/errors";
import { respond } from "@botops/src/server/route";

type Params = { params: Promise<{ cookieId: BotCookie["id"] }> };

export const PATCH = (request: Request, { params }: Params) =>
  respond(request, async (operator): Promise<BotCookie> => {
    assertAdmin(operator, "Editing a cookie");
    const { cookie } = (await request.json()) as { cookie?: unknown };
    if (typeof cookie !== "string" || cookie.trim().length === 0) {
      throw new RouteError("A cookie value is required", 400);
    }
    return updateBotCookie((await params).cookieId, cookie.trim());
  });

export const DELETE = (request: Request, { params }: Params) =>
  respond(request, async (operator): Promise<{ deleted: true }> => {
    assertAdmin(operator, "Deleting a cookie");
    await deleteBotCookie((await params).cookieId);
    return { deleted: true };
  });
