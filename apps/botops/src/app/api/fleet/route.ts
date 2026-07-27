import { readBotStates, readHostStates } from "@botops/src/server/fleet";
import { respond } from "@botops/src/server/route";
import type { FleetPayload } from "@botops/src/types/api-payload";

export const GET = (request: Request) =>
  respond(request, async (): Promise<FleetPayload> => {
    const [bots, hosts] = await Promise.all([
      readBotStates(),
      readHostStates(),
    ]);
    return { bots, hosts };
  });
