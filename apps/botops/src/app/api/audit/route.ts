import { RouteError } from "@botops/src/server/errors";
import { respond } from "@botops/src/server/route";
import type { AuditPayload } from "@botops/src/types/api-payload";

export const GET = (request: Request) =>
  respond(request, async (): Promise<AuditPayload> => {
    // Nothing persists operator commands yet — the commands route logs the "who" to stdout
    throw new RouteError(
      "The audit log needs an apps/api endpoint — nothing persists operator commands yet",
      501,
    );
  });
