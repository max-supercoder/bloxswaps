import type { Bot } from "@bloxswaps/database";
import {
  BOT_TIMELINE_SIZE,
  EVENTS_PAGE_SIZE,
} from "@botops/src/constants/read-model";
import { readBotState } from "@botops/src/server/fleet";
import { readCaptchaSince, readEvents } from "@botops/src/server/redis";
import { respond } from "@botops/src/server/route";
import type { BotDetailPayload } from "@botops/src/types/api-payload";

export const GET = (
  request: Request,
  { params }: { params: Promise<{ botId: Bot["id"] }> },
) =>
  respond(request, async (): Promise<BotDetailPayload> => {
    const { botId } = await params;

    // The stream is one feed for the whole fleet, so a bot's timeline is a filter over the page
    const [bot, captchaSince, events] = await Promise.all([
      readBotState(botId),
      readCaptchaSince(botId),
      readEvents(null, EVENTS_PAGE_SIZE),
    ]);

    return {
      bot,
      captchaSince,
      timeline: events
        .filter((event) => event.botId === botId)
        .slice(0, BOT_TIMELINE_SIZE),
    };
  });
