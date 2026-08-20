import type { Bot } from "@bloxswaps/database";
import { readLiveTrade } from "@botops/src/server/live-trade";
import { respond } from "@botops/src/server/route";
import type { LiveTrade } from "@botops/src/types/live-trade";

type Params = { params: Promise<{ botId: Bot["id"] }> };

export const GET = (request: Request, { params }: Params) =>
  respond(
    request,
    async (): Promise<LiveTrade | null> => readLiveTrade((await params).botId),
  );
