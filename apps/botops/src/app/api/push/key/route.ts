import { env } from "@botops/env.mts";
import { respond } from "@botops/src/server/route";
import type { PushKeyPayload } from "@botops/src/types/notification";

// The VAPID public key is safe in a browser — a subscription cannot be made without it, and it is
// inert without the private half, which never leaves the console
export const GET = (request: Request) =>
  respond(
    request,
    async (): Promise<PushKeyPayload> => ({
      publicKey: env.WEB_PUSH_PUBLIC_KEY ?? null,
    }),
  );
