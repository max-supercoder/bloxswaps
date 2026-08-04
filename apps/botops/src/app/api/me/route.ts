import { respond } from "@botops/src/server/route";
import type { Operator } from "@botops/src/types/operator";

// Every command is gated server-side too — this is only so denied controls render as disabled
export const GET = (request: Request) =>
  respond(request, async (operator): Promise<Operator> => operator);
