import type { EventsPayload } from "@botops/src/types/api-payload";
import type { FleetEvent } from "@botops/src/types/fleet-event";
import { api, handleError } from "./instance";

// `after` is the id of the newest event already on screen; omitting it asks for the latest page.
const list = async (after: FleetEvent["id"] | null) => {
  try {
    const { data } = await api.get<ApiResponse<EventsPayload>>("/events", {
      params: after ? { after } : undefined,
    });
    return data.data;
  } catch (error) {
    throw handleError(error, "Failed to load the event feed");
  }
};

export const events = { list };
