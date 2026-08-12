import { assertAdmin } from "@botops/src/server/access";
import { previewCookie } from "@botops/src/server/cookie-check";
import { RouteError } from "@botops/src/server/errors";
import { respond } from "@botops/src/server/route";
import type { CookiePreview } from "@botops/src/types/cookie-check";
import { z } from "zod";

const bodySchema = z.object({ cookie: z.string().min(1) });

// A static segment, so it is matched before /bots/[botId] and can never be read as a bot id
export const POST = (request: Request) =>
  respond(request, async (operator): Promise<CookiePreview> => {
    assertAdmin(operator, "Checking a cookie");

    const body = bodySchema.safeParse(await request.json());
    if (!body.success) throw new RouteError("A cookie is required", 400);

    console.info("botops cookie preview", { actorEmail: operator.email });

    return previewCookie(body.data.cookie);
  });
