import type { PushKeyPayload } from "@botops/src/types/notification";
import { api, handleError } from "./instance";

// publicKey is null when the console has no VAPID keys, so nothing can be sent from it at all
const key = async () => {
  try {
    const { data } = await api.get<ApiResponse<PushKeyPayload>>("/push/key");
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to read the push key");
  }
};

// The browser's own subscription is the body, verbatim — endpoint plus the keys it decrypts with
const subscribe = async (subscription: PushSubscriptionJSON) => {
  try {
    await api.post("/push/subscribe", subscription);
  } catch (error) {
    throw handleError(error, "Failed to register this device");
  }
};

const unsubscribe = async (endpoint: PushSubscription["endpoint"]) => {
  try {
    await api.delete("/push/subscribe", { data: { endpoint } });
  } catch (error) {
    throw handleError(error, "Failed to remove this device");
  }
};

const test = async (endpoint: PushSubscription["endpoint"]) => {
  try {
    await api.post("/push/test", { endpoint });
  } catch (error) {
    throw handleError(error, "Failed to send the test notification");
  }
};

export const notifications = { key, subscribe, test, unsubscribe };
