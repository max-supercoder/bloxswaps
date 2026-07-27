import { EVENTS_PAGE_SIZE } from "@botops/src/constants/read-model";
import { readEvents } from "@botops/src/server/redis";
import { respond } from "@botops/src/server/route";
import type { EventsPayload } from "@botops/src/types/api-payload";

export const GET = (request: Request) =>
  respond(request, async (): Promise<EventsPayload> => {
    const after = new URL(request.url).searchParams.get("after");
    const events = await readEvents(after, EVENTS_PAGE_SIZE);
    // An empty page means nothing is newer than `after`, so hand it back — a null cursor would ask
    // for the whole latest page again on the next poll instead of continuing incrementally.
    return { events, cursor: events[0]?.id ?? after };
  });
