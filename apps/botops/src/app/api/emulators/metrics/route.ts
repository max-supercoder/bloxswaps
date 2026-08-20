import { assertAdmin } from "@botops/src/server/access";
import { parseHostIp, readHostMetrics } from "@botops/src/server/emulators";
import { respond } from "@botops/src/server/route";
import type { HostMetrics } from "@botops/src/types/emulator";

export const GET = (request: Request) =>
  respond(request, async (operator): Promise<HostMetrics> => {
    assertAdmin(operator, "Reading a host's metrics");
    const ip = parseHostIp(new URL(request.url).searchParams.get("ip"));
    return readHostMetrics(ip);
  });
