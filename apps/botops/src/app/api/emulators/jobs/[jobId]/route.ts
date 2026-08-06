import { assertAdmin } from "@botops/src/server/access";
import {
  parseHostIp,
  parseJobId,
  readProvisionJob,
} from "@botops/src/server/emulators";
import { respond } from "@botops/src/server/route";
import type { ProvisionJob } from "@botops/src/types/emulator";

// The job lives in a file on the host that ran it, so the ip is as much of its address as the id
export const GET = (
  request: Request,
  { params }: { params: Promise<{ jobId: ProvisionJob["jobId"] }> },
) =>
  respond(request, async (operator): Promise<ProvisionJob> => {
    assertAdmin(operator, "Reading a provisioning job");
    const ip = parseHostIp(new URL(request.url).searchParams.get("ip"));
    return readProvisionJob(ip, parseJobId((await params).jobId));
  });
