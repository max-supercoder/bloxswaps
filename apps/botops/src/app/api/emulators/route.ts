import { assertAdmin } from "@botops/src/server/access";
import {
  parseHostIp,
  readEmulatorInventory,
} from "@botops/src/server/emulators";
import { respond } from "@botops/src/server/route";
import type { EmulatorInventory } from "@botops/src/types/emulator";

export const GET = (request: Request) =>
  respond(request, async (operator): Promise<EmulatorInventory> => {
    assertAdmin(operator, "Reading a host's emulators");
    const ip = parseHostIp(new URL(request.url).searchParams.get("ip"));
    return readEmulatorInventory(ip);
  });
