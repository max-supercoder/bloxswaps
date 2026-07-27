import { respond } from "@botops/src/server/route";
import type { Operator } from "@botops/src/types/operator";

// The role gate is enforced server-side on every command, but the console also has to render a
// moderator's denied controls as disabled rather than broken, so it needs to know who it has.
export const GET = (request: Request) =>
  respond(request, async (operator): Promise<Operator> => operator);
