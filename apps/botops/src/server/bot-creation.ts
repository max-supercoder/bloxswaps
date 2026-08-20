import { MM2_PLACE_ID } from "@bloxswaps/common";
import { type Bot, type BotCookie, Prisma } from "@bloxswaps/database";
import { classifyRobloxFailure, type RobloxClient } from "@bloxswaps/roblox";
import type {
  CreateBotRequest,
  CreateBotResult,
} from "@botops/src/types/bot-creation";
import type { EmulatorAdbProbe } from "@botops/src/types/emulator";
import { z } from "zod";
import { releaseAdbPort } from "./adb-port";
import { adbPortSchema, hostIpSchema } from "./bot-gateway";
import { probeEmulatorAdb } from "./emulators";
import { RouteError } from "./errors";
import { getPrisma } from "./prisma";
import { getRobloxClient, readRobloxErrorMessage } from "./roblox";
import { ensureJoinableVipServer } from "./vip-server";

const createBotRequestSchema = z.object({
  // The cookie is the account's credential â€” its identity (Bot.id, Bot.name) is resolved from it
  cookie: z.string().min(1, "a cookie is required"),
  ip: hostIpSchema,
  // A bot can be registered before its emulator exists, so the port may be left off entirely
  adbPort: adbPortSchema.nullish(),
  placeId: z.string().min(1).nullish(),
  lobbyOwner: z.boolean(),
});

// A scalar body has no path, and "  Expected string" reads as a bug â€” same wording as the emulators
const issueText = (error: z.ZodError) =>
  error.issues
    .map((issue) =>
      [issue.path.join("."), issue.message].filter(Boolean).join(" "),
    )
    .join("; ");

export const parseCreateBotRequest = (value: unknown): CreateBotRequest => {
  const result = createBotRequestSchema.safeParse(value);
  if (!result.success) {
    throw new RouteError(
      `Not a create-bot request: ${issueText(result.error)}`,
      400,
    );
  }
  return result.data;
};

type Account = Awaited<ReturnType<RobloxClient["getAuthenticatedUser"]>>;

/** The account behind the cookie is Roblox's word to take, so its refusal is the whole story */
const resolveAccount = async (
  cookie: BotCookie["cookie"],
): Promise<Account> => {
  try {
    return await getRobloxClient().getAuthenticatedUser(cookie);
  } catch (error) {
    const detail = readRobloxErrorMessage(error);
    const suffix = detail ? ` (${detail})` : "";
    switch (classifyRobloxFailure(error)) {
      case "rejected":
        throw new RouteError(
          `Roblox refused the cookie, so no bot was created${suffix}`,
          400,
        );
      case "challenge":
        throw new RouteError(
          `The cookie check hit a Roblox captcha, so no bot was created${suffix}`,
          400,
        );
      case "csrf":
        throw new RouteError(
          `The cookie check tripped its CSRF refresh and could not retry${suffix}`,
          502,
          true,
        );
      case "rate-limited":
        throw new RouteError(
          `Roblox rate-limited the cookie check, so no bot was created${suffix}`,
          429,
        );
      case "transient":
        throw new RouteError(
          `The account behind the cookie could not be confirmed right now${suffix}`,
          502,
          true,
        );
      case "unknown":
        throw new RouteError(
          `The cookie check answered in a way the console cannot read${suffix}`,
          502,
          true,
        );
    }
  }
};

// The write has already landed by the time this runs, so a probe that cannot be made is reported
// rather than raised â€” losing it in a 502 would leave the operator unsure the bot even landed.
const probeAfterWrite = async (
  ip: Bot["ip"],
  adbPort: NonNullable<Bot["adbPort"]>,
): Promise<EmulatorAdbProbe> => {
  try {
    return await probeEmulatorAdb(ip, adbPort);
  } catch (error) {
    if (!(error instanceof RouteError)) throw error;
    console.error("botops create probe failed", ip, adbPort, error);
    return {
      reachable: false,
      detail: error.expose
        ? error.message
        : "The bot service could not be asked â€” check the botops logs",
    };
  }
};

/**
 * Put a new bot on the roster. The bot's id IS the account's numeric Roblox user id and its name IS
 * the account's username, so the only identity input is the cookie. The bot is created disabled â€”
 * the operator flips it on once the emulator is actually ready to serve it.
 */
export const createBot = async (
  request: CreateBotRequest,
): Promise<CreateBotResult> => {
  const { cookie, ip, adbPort, lobbyOwner } = request;
  const account = await resolveAccount(cookie);
  const botId = String(account.id);
  const placeId = request.placeId ?? MM2_PLACE_ID;
  // Before the row is written: a bot with no joinable VIP server is one no trader can be sent to,
  // and finding that out here costs an operator a retry rather than a silent bot on the roster.
  const linkCode = await ensureJoinableVipServer(account.id, placeId, cookie);
  const prisma = getPrisma();

  // The cookie names a specific account, so a duplicate here is a real existing bot
  const existing = await prisma.bot.findUnique({
    where: { id: botId },
    select: { id: true, name: true },
  });
  if (existing) {
    throw new RouteError(
      `Bot ${existing.name} (${botId}) is already on the roster`,
      409,
    );
  }

  let bot: CreateBotResult["bot"];
  let displaced: CreateBotResult["displaced"] = [];
  try {
    // The bot and its first cookie land together â€” a bot with no cookie is a bot that cannot trade
    const created = await prisma.$transaction(async (tx) => {
      // Inside the transaction: a create that fails below must not leave another bot stripped of
      // the port it is still driving
      displaced = adbPort ? await releaseAdbPort(tx, ip, adbPort) : [];

      const row = await tx.bot.create({
        data: {
          id: botId,
          name: account.name,
          ip,
          adbPort: adbPort ?? null,
          placeId,
          linkCode,
          enabled: false,
          lobbyOwner,
        },
        select: { id: true, name: true, ip: true, adbPort: true },
      });
      await tx.botCookie.create({
        data: { botId, cookie },
      });
      return row;
    });
    bot = {
      id: created.id,
      name: created.name,
      ip: created.ip,
      adbPort: created.adbPort,
      placeId,
      linkCode,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      // Raced with another create (id pkey), or the username already belongs to a different bot (name)
      const target = error.meta?.target;
      const collidedOnId = Array.isArray(target)
        ? target.includes("id")
        : target === "id";
      throw new RouteError(
        collidedOnId
          ? `Bot ${account.name} (${botId}) is already on the roster`
          : `Another bot already carries the name ${account.name}`,
        409,
      );
    }
    throw error;
  }

  // Same contract as wiring: the row is written first, then the probe says what is true right now
  return {
    bot,
    displaced,
    probe: adbPort ? await probeAfterWrite(ip, adbPort) : null,
  };
};
