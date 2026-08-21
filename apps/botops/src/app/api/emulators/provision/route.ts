import { assertAdmin } from "@botops/src/server/access";
import {
  parseProvisionRequest,
  provisionEmulators,
} from "@botops/src/server/emulators";
import { respond } from "@botops/src/server/route";
import type { ProvisionJobHandle } from "@botops/src/types/emulator";

export const POST = (request: Request) =>
  respond(request, async (operator): Promise<ProvisionJobHandle> => {
    assertAdmin(operator, "Provisioning an emulator");
    const provision = parseProvisionRequest(await request.json());

    console.info("botops emulator provision", {
      actorEmail: operator.email,
      ip: provision.ip,
      instances: provision.instances,
      template: provision.template ?? null,
    });

    return provisionEmulators(provision);
  });
