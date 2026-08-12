import { assertAdmin } from "@botops/src/server/access";
import {
  deleteEmulator,
  parseDeleteRequest,
} from "@botops/src/server/emulators";
import { respond } from "@botops/src/server/route";
import type { ProvisionJobHandle } from "@botops/src/types/emulator";

export const POST = (request: Request) =>
  respond(request, async (operator): Promise<ProvisionJobHandle> => {
    assertAdmin(operator, "Deleting an emulator");
    const remove = parseDeleteRequest(await request.json());

    console.warn("botops emulator delete", {
      actorEmail: operator.email,
      ip: remove.ip,
      index: remove.index,
      name: remove.name,
    });

    return deleteEmulator(remove);
  });
