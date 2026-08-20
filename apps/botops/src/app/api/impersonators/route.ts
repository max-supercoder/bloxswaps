import { assertAdmin } from "@botops/src/server/access";
import { scanForImpersonators } from "@botops/src/server/impersonators";
import { respond } from "@botops/src/server/route";
import type { ImpersonatorScan } from "@botops/src/types/impersonator";

// POST, not GET: a scan reads every live lobby over the wire, so it is an action an operator takes
// rather than something a page load can trigger on its own.
export const POST = (request: Request) =>
  respond(request, async (operator): Promise<ImpersonatorScan> => {
    assertAdmin(operator, "Scanning lobbies for impersonators");

    const scan = await scanForImpersonators();
    console.info("botops impersonator scan", {
      actorEmail: operator.email,
      lobbiesRead: scan.lobbiesRead,
      sightings: scan.sightings.length,
      failures: scan.failures.length,
    });

    return scan;
  });
