import { sendPush } from "@botops/src/server/push-sender";
import {
  parsePushEndpoint,
  readSubscription,
} from "@botops/src/server/push-subscriptions";
import { respond } from "@botops/src/server/route";

// Proves the whole path — worker, permission, push service — without waiting for a bot to fail.
// Only ever to the device that asked, so nobody can buzz the rest of the team from here.
export const POST = (request: Request) =>
  respond(request, async (operator): Promise<void> => {
    const stored = await readSubscription(await parsePushEndpoint(request));
    await sendPush(stored, {
      title: "botops notifications are on",
      body: `${operator.email} will get bot, cookie and host alerts on this device`,
      tag: "test",
      url: "/",
    });
  });
