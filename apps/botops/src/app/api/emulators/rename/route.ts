import { assertAdmin } from "@botops/src/server/access";
import {
  parseRenameRequest,
  renameEmulator,
} from "@botops/src/server/emulators";
import { respond } from "@botops/src/server/route";
import type { ProvisionJobHandle } from "@botops/src/types/emulator";

export const POST = (request: Request) =>
  respond(request, async (operator): Promise<ProvisionJobHandle> => {
    assertAdmin(operator, "Renaming an emulator");
    const rename = parseRenameRequest(await request.json());

    console.info("botops emulator rename", {
      actorEmail: operator.email,
      ip: rename.ip,
      index: rename.index,
      name: rename.name,
    });

    return renameEmulator(rename);
  });
