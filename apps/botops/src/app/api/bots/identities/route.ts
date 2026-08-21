import { assertAdmin } from "@botops/src/server/access";
import { readBotIdentities } from "@botops/src/server/bot-identity";
import { respond } from "@botops/src/server/route";
import type { ProvisionIdentity } from "@botops/src/types/emulator";

export const GET = (request: Request) =>
  respond(request, async (operator): Promise<ProvisionIdentity[]> => {
    assertAdmin(operator, "Reading the fleet's device identities");
    return readBotIdentities();
  });
