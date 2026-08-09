import type { Bot, BotCookie } from "@bloxswaps/database";
import type { JoinProbe } from "@bloxswaps/roblox";
import { env } from "@botops/env.mts";
import {
  CAPTCHA_CONFIRM_PROBE_DELAY_MS,
  CAPTCHA_CONFIRM_PROBES,
  CAPTCHA_JOB_TTL_SECONDS,
  CAPTCHA_KEY_PREFIX,
  NEGTVN_CLEARED_STATUSES,
  NEGTVN_DEFAULT_BASE_URL,
  NEGTVN_REQUEST_TIMEOUT_MS,
  NEGTVN_TERMINAL_STATUSES,
} from "@botops/src/constants/captcha";
import type {
  CaptchaSolve,
  CaptchaSolveHandle,
  CaptchaSolveJob,
  CaptchaSolveOutcome,
} from "@botops/src/types/captcha-solve";
import { z } from "zod";
import { RouteError } from "./errors";
import { getPrisma } from "./prisma";
import { getRedis } from "./redis";
import { getRobloxClient } from "./roblox";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// A console with no key is a valid deployment: nothing arms at boot and the action says why it is
// unavailable the moment an operator reaches for it.
const negtvnKey = (): NonNullable<typeof env.NEGTVN_KEY> => {
  const key = env.NEGTVN_KEY;
  if (!key) {
    throw new RouteError(
      "NEGTVN_KEY is not set — this console cannot pay for a captcha solve",
      501,
      true,
    );
  }
  return key;
};

// NegTVN answers in snake_case, and only the fields the console acts on are read
const startSchema = z.object({
  job_id: z.string().min(1),
  queued: z.boolean().nullish(),
  balance_cp: z.number().nullish(),
});

const jobStatusSchema = z.object({
  status: z.string().nullish(),
  error_detail: z.string().nullish(),
});

const errorSchema = z.object({
  error: z
    .object({ message: z.string().nullish(), code: z.string().nullish() })
    .nullish(),
});

// NegTVN phrases its own refusals better than we can, so its words are passed through untouched
const readNegtvnError = (body: unknown) => {
  const result = errorSchema.safeParse(body);
  if (!result.success) return "unknown error";
  const { message, code } = result.data.error ?? {};
  return message ?? code ?? "unknown error";
};

const negtvnFetch = async <T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> => {
  const baseUrl = env.NEGTVN_BASE_URL ?? NEGTVN_DEFAULT_BASE_URL;
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${negtvnKey()}`,
      "Content-Type": "application/json",
    },
    // A cached job status would be a poll that repeats an old answer instead of advancing the job
    cache: "no-store",
    signal: AbortSignal.timeout(NEGTVN_REQUEST_TIMEOUT_MS),
  }).catch((error: unknown) => {
    throw new RouteError(
      `NegTVN ${path} could not be reached: ${error instanceof Error ? error.message : "unknown error"}`,
      502,
      true,
    );
  });

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new RouteError(
      `NegTVN ${path} answered ${response.status}: ${readNegtvnError(body)}`,
      502,
      true,
    );
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    throw new RouteError(
      `NegTVN ${path} answered something this console cannot read: ${result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`).join("; ")}`,
      502,
      true,
    );
  }
  return result.data;
};

const joinProbeSchema = z.object({
  state: z.enum(["clean", "captcha", "failed"]),
  status: z.number().nullable(),
  message: z.string().nullable(),
  // Input is untrusted JSON off a Redis key, not a JoinProbe — only the parsed output is one
}) satisfies z.ZodType<JoinProbe, z.ZodTypeDef, unknown>;

const storedJobSchema = z.object({
  botId: z.string(),
  cookieId: z.string(),
  startedAt: z.number(),
  outcome: z
    .object({
      state: z.enum(["solved", "not-solved", "failed"]),
      status: z.string().nullable(),
      detail: z.string().nullable(),
      join: joinProbeSchema.nullable(),
    })
    .nullable(),
}) satisfies z.ZodType<CaptchaSolveJob, z.ZodTypeDef, unknown>;

const jobKey = (jobId: CaptchaSolve["jobId"]) =>
  `${CAPTCHA_KEY_PREFIX}${jobId}`;

const writeJob = async (
  jobId: CaptchaSolve["jobId"],
  job: CaptchaSolveJob,
): Promise<void> => {
  const redis = await getRedis();
  await redis.set(jobKey(jobId), JSON.stringify(job), {
    expiration: { type: "EX", value: CAPTCHA_JOB_TTL_SECONDS },
  });
};

// The record is what proves the id in the URL belongs to this cookie — an id this console never
// started reaches neither NegTVN nor Roblox.
const readJob = async (
  jobId: CaptchaSolve["jobId"],
  botId: Bot["id"],
  cookieId: BotCookie["id"],
): Promise<CaptchaSolveJob> => {
  const redis = await getRedis();
  const value = await redis.get(jobKey(jobId));
  if (!value) {
    throw new RouteError(
      `No solve ${jobId} on record — it was never started here, or it expired`,
      404,
    );
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(value);
  } catch {
    throw new RouteError(`Solve ${jobId} is not JSON`, 502);
  }

  const result = storedJobSchema.safeParse(decoded);
  if (!result.success) {
    throw new RouteError(`Solve ${jobId} is not a job this console wrote`, 502);
  }
  if (result.data.botId !== botId || result.data.cookieId !== cookieId) {
    throw new RouteError(
      `Solve ${jobId} was not started for cookie ${cookieId} on bot ${botId}`,
      404,
    );
  }
  return result.data;
};

// NegTVN keys a job by the account's own username, and only a join probe can confirm the solve —
// so a bot with no place to join is one whose solve could never be believed, and is refused here.
const readSolveTarget = async (
  botId: Bot["id"],
): Promise<{ name: Bot["name"]; placeId: NonNullable<Bot["placeId"]> }> => {
  const bot = await getPrisma().bot.findUnique({
    where: { id: botId },
    select: { name: true, placeId: true },
  });
  if (!bot) throw new RouteError(`No bot ${botId} on the roster`, 404);
  if (!bot.placeId) {
    throw new RouteError(
      `Bot ${botId} has no place id, so a solve could not be confirmed`,
      409,
    );
  }
  return { name: bot.name, placeId: bot.placeId };
};

// NegTVN saying "success" is their word. Redemption is async, so a cleared account answers with the
// challenge for a moment longer — only our own join probe says the bot can get in.
const confirmClear = async (
  botId: Bot["id"],
  cookie: BotCookie["cookie"],
  status: CaptchaSolve["status"],
  detail: CaptchaSolve["detail"],
): Promise<CaptchaSolveOutcome> => {
  const { placeId } = await readSolveTarget(botId);

  let join = await getRobloxClient().probeJoin(cookie, Number(placeId));
  for (
    let probe = 1;
    probe < CAPTCHA_CONFIRM_PROBES && join.state !== "clean";
    probe++
  ) {
    await sleep(CAPTCHA_CONFIRM_PROBE_DELAY_MS);
    join = await getRobloxClient().probeJoin(cookie, Number(placeId));
  }

  return {
    state: join.state === "clean" ? "solved" : "not-solved",
    status,
    detail,
    join,
  };
};

// Deliberately not locked per cookie. A lock would stop two concurrent starts spending twice, but it
// would equally block the retry an operator wants after a not-solved outcome until the lock expired -
// and a paid retry is the point of the button. The panel hides it while a job is unsettled and puts a
// confirm in front of it, so double-spending needs someone calling the route directly.
export const startCaptchaSolve = async (
  botId: Bot["id"],
  cookieId: BotCookie["id"],
  cookie: BotCookie["cookie"],
): Promise<CaptchaSolveHandle> => {
  const { name } = await readSolveTarget(botId);

  // NegTVN solves AND redeems from the cookie alone — we never see a challenge id or a token
  const { job_id, queued, balance_cp } = await negtvnFetch(
    "/v1/captcha",
    startSchema,
    { method: "POST", body: JSON.stringify({ username: name, cookie }) },
  );

  await writeJob(job_id, {
    botId,
    cookieId,
    startedAt: Date.now(),
    outcome: null,
  });
  return {
    jobId: job_id,
    queued: queued ?? null,
    balanceCp: balance_cp ?? null,
  };
};

// The poll IS the job: nothing runs on our side between two of these, so this is where NegTVN is
// read, where the confirming probe happens, and where the outcome is written down.
export const advanceCaptchaSolve = async (
  botId: Bot["id"],
  cookieId: BotCookie["id"],
  cookie: BotCookie["cookie"],
  jobId: CaptchaSolve["jobId"],
): Promise<CaptchaSolve> => {
  const job = await readJob(jobId, botId, cookieId);
  if (job.outcome) return { jobId, ...job.outcome };

  const { status, error_detail } = await negtvnFetch(
    `/v1/jobs/${encodeURIComponent(jobId)}`,
    jobStatusSchema,
  );
  // Both status sets are lower-case, so the case is folded once here rather than at each lookup
  const jobStatus = status?.toLowerCase() ?? null;
  const detail = error_detail ?? null;

  if (!jobStatus || !NEGTVN_TERMINAL_STATUSES.has(jobStatus)) {
    return { jobId, state: "running", status: jobStatus, detail, join: null };
  }

  // A probe that never got an answer throws rather than settling the job as unsolved — the outcome
  // stays unwritten and the next poll asks Roblox again.
  const outcome: CaptchaSolveOutcome = NEGTVN_CLEARED_STATUSES.has(jobStatus)
    ? await confirmClear(botId, cookie, jobStatus, detail)
    : { state: "failed", status: jobStatus, detail, join: null };

  await writeJob(jobId, { ...job, outcome });
  return { jobId, ...outcome };
};
