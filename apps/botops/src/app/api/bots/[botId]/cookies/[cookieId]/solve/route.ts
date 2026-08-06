import type { Bot, BotCookie } from "@bloxswaps/database";
import { assertAdmin } from "@botops/src/server/access";
import {
  advanceCaptchaSolve,
  startCaptchaSolve,
} from "@botops/src/server/captcha-solve";
import { readBotCookie } from "@botops/src/server/cookies";
import { RouteError } from "@botops/src/server/errors";
import { respond } from "@botops/src/server/route";
import type {
  CaptchaSolve,
  CaptchaSolveHandle,
} from "@botops/src/types/captcha-solve";

export const POST = (
  request: Request,
  {
    params,
  }: { params: Promise<{ botId: Bot["id"]; cookieId: BotCookie["id"] }> },
) =>
  respond(request, async (operator): Promise<CaptchaSolveHandle> => {
    assertAdmin(operator, "Solving a captcha");
    const { botId, cookieId } = await params;
    const { cookie } = await readBotCookie(botId, cookieId);

    return startCaptchaSolve(botId, cookieId, cookie);
  });

// The poll drives the job: NegTVN is read here, and so is Roblox once NegTVN says it cleared
export const GET = (
  request: Request,
  {
    params,
  }: { params: Promise<{ botId: Bot["id"]; cookieId: BotCookie["id"] }> },
) =>
  respond(request, async (operator): Promise<CaptchaSolve> => {
    assertAdmin(operator, "Reading a captcha solve");
    const { botId, cookieId } = await params;

    const jobId = new URL(request.url).searchParams.get("jobId");
    if (!jobId) throw new RouteError("A jobId is required", 400);

    const { cookie } = await readBotCookie(botId, cookieId);
    return advanceCaptchaSolve(botId, cookieId, cookie, jobId);
  });
