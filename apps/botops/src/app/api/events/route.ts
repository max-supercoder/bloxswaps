import { EVENTS_PAGE_SIZE } from "@botops/src/constants/read-model";
import { readEvents } from "@botops/src/server/redis";
import { respond } from "@botops/src/server/route";
import type { EventsPayload } from "@botops/src/types/api-payload";

export const GET = (request: Request) =>
  respond(request, async (): Promise<EventsPayload> => {
    const after = new URL(request.url).searchParams.get("after");
    const events = await readEvents(after, EVENTS_PAGE_SIZE);
    // Hand `after` back on an empty page — a null cursor would re-request the whole latest page
    return { events, cursor: events[0]?.id ?? after };
  });
