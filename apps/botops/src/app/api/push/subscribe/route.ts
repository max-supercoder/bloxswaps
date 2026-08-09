import {
  deleteSubscription,
  parsePushEndpoint,
  parsePushSubscription,
  saveSubscription,
} from "@botops/src/server/push-subscriptions";
import { respond } from "@botops/src/server/route";
import type { PushSubscriptionPayload } from "@botops/src/types/notification";

// Every operator opts their own devices in — nobody is ever subscribed for them
export const POST = (request: Request) =>
  respond(request, async (operator): Promise<PushSubscriptionPayload> => {
    const subscription = await parsePushSubscription(request);
    const { email, createdAt } = await saveSubscription(
      subscription,
      operator.email,
    );
    console.info("botops push subscribed", { actorEmail: operator.email });
    return { email, createdAt };
  });

export const DELETE = (request: Request) =>
  respond(request, async (operator): Promise<void> => {
    await deleteSubscription(await parsePushEndpoint(request));
    console.info("botops push unsubscribed", { actorEmail: operator.email });
  });
