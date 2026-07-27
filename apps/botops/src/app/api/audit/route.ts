import { RouteError } from "@botops/src/server/errors";
import { respond } from "@botops/src/server/route";
import type { AuditPayload } from "@botops/src/types/api-payload";

export const GET = (request: Request) =>
  respond(request, async (): Promise<AuditPayload> => {
    // No Prisma table records operator commands and apps/api exposes no audit endpoint, so there is
    // nothing to read. The commands route logs every "who" to stdout until one exists.
    throw new RouteError(
      "The audit log needs an apps/api endpoint — nothing persists operator commands yet",
      501,
    );
  });
