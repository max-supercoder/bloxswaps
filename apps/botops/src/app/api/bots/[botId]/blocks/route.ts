import type { Bot } from "@bloxswaps/database";
import { assertCanRun } from "@botops/src/server/access";
import {
  blockUser,
  readBlocklist,
  unblockUser,
} from "@botops/src/server/blocks";
import { RouteError } from "@botops/src/server/errors";
import { respond } from "@botops/src/server/route";
import type { Blocklist, BlockResult } from "@botops/src/types/block";

type Params = { params: Promise<{ botId: Bot["id"] }> };

// Roblox's own numeric id, not User["robloxUserId"] — a blocked player has no Bloxswaps row
const readUserId = async (request: Request): Promise<number> => {
  const { userId } = (await request.json()) as { userId?: unknown };
  if (
    typeof userId !== "number" ||
    !Number.isSafeInteger(userId) ||
    userId <= 0
  ) {
    throw new RouteError("A positive roblox userId is required", 400);
  }
  return userId;
};

export const GET = (request: Request, { params }: Params) =>
  respond(
    request,
    async (): Promise<Blocklist> => readBlocklist((await params).botId),
  );

export const POST = (request: Request, { params }: Params) =>
  respond(request, async (operator): Promise<BlockResult> => {
    assertCanRun(operator, "blockUserImmediately");
    return blockUser((await params).botId, await readUserId(request));
  });

export const DELETE = (request: Request, { params }: Params) =>
  respond(request, async (operator): Promise<BlockResult> => {
    assertCanRun(operator, "blockUserImmediately");
    return unblockUser((await params).botId, await readUserId(request));
  });
