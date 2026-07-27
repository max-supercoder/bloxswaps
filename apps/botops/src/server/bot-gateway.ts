import { env } from "@botops/env.mts";
import {
  commandTimeoutMs,
  IMPLEMENTED_COMMANDS,
} from "@botops/src/constants/commands";
import { OPERATOR_MESSAGE_TYPES } from "@botops/src/constants/lobby";
import type {
  BotCommand,
  BotCommandAck,
  BotCommandName,
} from "@botops/src/types/bot-command";
import { io } from "socket.io-client";
import { z } from "zod";
import { RouteError } from "./errors";

// The connect handshake is a round trip, not a recovery — it fails fast or not at all.
const CONNECT_TIMEOUT_MS = 15_000;

// syncAllBotInventories and updateItemImages register their callback as the FIRST socket argument,
// so they must be emitted with no payload at all.
const CALLBACK_FIRST_COMMANDS: BotCommandName[] = [
  "syncAllBotInventories",
  "updateItemImages",
];

const botIdSchema = z.string().min(1);

const withBotId = <T extends BotCommandName>(name: T) =>
  z.object({ name: z.literal(name), botId: botIdSchema });

const withOptionalBotId = <T extends BotCommandName>(name: T) =>
  z.object({ name: z.literal(name), botId: botIdSchema.optional() });

const withRequiredSweepTarget = <T extends BotCommandName>(name: T) =>
  z.object({
    name: z.literal(name),
    botId: botIdSchema,
    unblockBanned: z.boolean().optional(),
  });

const commandSchema = z.discriminatedUnion("name", [
  withBotId("restartBot"),
  withBotId("resetVipServer"),
  withOptionalBotId("getLobbyPlayerStatuses"),
  withOptionalBotId("clearLobby"),
  // clearBlocklist and cleanupBot throw "botId is required" in the gateway — only
  // getLobbyPlayerStatuses, clearLobby and triggerItemDetailsSync go through resolveTargetBotId and
  // can fall back to whichever bot is available. Requiring it here makes an omission a 400 at parse
  // time rather than a 502 relayed back from the bot service.
  withRequiredSweepTarget("clearBlocklist"),
  z.object({
    name: z.literal("clearAllBlocklists"),
    unblockBanned: z.boolean().optional(),
  }),
  withRequiredSweepTarget("cleanupBot"),
  z.object({ name: z.literal("cleanupAllBots") }),
  withBotId("getBotInventory"),
  withBotId("syncBotInventory"),
  z.object({ name: z.literal("syncAllBotInventories") }),
  withOptionalBotId("triggerItemDetailsSync"),
  z.object({ name: z.literal("updateItemImages") }),
  z.object({ name: z.literal("getUserInventory"), userId: z.string().min(1) }),
  withBotId("restartEmulator"),
  z.object({
    name: z.literal("setDrain"),
    botId: botIdSchema,
    drain: z.boolean(),
  }),
  z.object({
    name: z.literal("blockUserImmediately"),
    botId: botIdSchema,
    userId: z.number().int(),
  }),
  z.object({
    name: z.literal("clearDelayedBlock"),
    botId: botIdSchema,
    userId: z.number().int(),
  }),
  z.object({
    name: z.literal("sendUserMessage"),
    botId: botIdSchema,
    playerName: z.string().min(1),
    messageType: z.nativeEnum(OPERATOR_MESSAGE_TYPES),
    extraData: z.string().optional(),
  }),
  z.object({
    name: z.literal("sendTradeRequest"),
    botId: botIdSchema,
    playerName: z.string().min(1),
  }),
  z.object({
    name: z.literal("declineTrade"),
    botId: botIdSchema,
    targetUserId: z.number().int().optional(),
  }),
  z.object({
    name: z.literal("staggeredRestart"),
    botIds: z.array(botIdSchema).min(1),
  }),
]);

// Extra ack fields (the lobby player list, the clear-lobby counts, an inventory read's `data`) ride
// along untouched; the api client declares the richer shape per command, exactly as apps/web
// declares a response DTO.
//
// `message` is OPTIONAL because five implemented handlers never send one — getBotInventory,
// getUserInventory, syncAllBotInventories, triggerItemDetailsSync and updateItemImages answer with
// `data` / `results` / `updated`+`skipped` instead. Requiring it turned a working command into a
// 502 and threw away the payload, which for the two inventory reads is the entire point of calling.
const ackSchema = z
  .object({ success: z.boolean(), message: z.string().optional() })
  .passthrough();

// What the operator reads when a handler acked without a sentence of its own.
const ackMessage = (name: BotCommandName, message: string | undefined) =>
  message ?? `${name} completed`;

export const parseCommand = (body: unknown): BotCommand => {
  const result = commandSchema.safeParse(body);
  if (!result.success) {
    throw new RouteError(
      `Not a bot command: ${result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`).join("; ")}`,
      400,
    );
  }
  return result.data;
};

export const sendCommand = async (
  command: BotCommand,
): Promise<BotCommandAck> => {
  const { BOT_SOCKETIO_URL, SITE_AUTH_KEY } = env;
  if (!BOT_SOCKETIO_URL || !SITE_AUTH_KEY) {
    throw new RouteError(
      "BOT_SOCKETIO_URL and SITE_AUTH_KEY must be set — commands go to the bot service's admin gateway, never to the browser",
      500,
    );
  }

  const { name, ...payload } = command;

  if (!IMPLEMENTED_COMMANDS.has(name)) {
    throw new RouteError(
      `The bot service does not expose ${name} yet, so nothing was sent. It is one of the events ARCHITECTURE.md lists as still to add.`,
      501,
      true,
    );
  }

  const socket = io(BOT_SOCKETIO_URL, {
    path: "/socket.io/",
    // websocket first, but an ingress that does not forward the Upgrade header fails it outright —
    // admin traffic to this gateway has historically gone over polling. Listing polling second is
    // not enough on its own: socket.io-client gives up after the first transport unless
    // tryAllTransports is set, which is why a proxied gateway reads as "websocket error".
    transports: ["websocket", "polling"],
    tryAllTransports: true,
    auth: { key: SITE_AUTH_KEY },
    timeout: CONNECT_TIMEOUT_MS,
    reconnection: false,
  });

  try {
    await new Promise<void>((resolve, reject) => {
      socket.once("connect", resolve);
      socket.once("connect_error", (error: Error) =>
        reject(
          // "unreachable" and "the command failed" are different problems with different fixes, so
          // the operator gets to see which one happened.
          new RouteError(
            `Could not reach the bot service to send the command: ${error.message}`,
            502,
            true,
          ),
        ),
      );
    });

    const args = CALLBACK_FIRST_COMMANDS.includes(name) ? [] : [payload];
    const ack = await socket
      .timeout(commandTimeoutMs(name))
      .emitWithAck(name, ...args)
      .catch(() => {
        // emitWithAck rejects on timeout with a bare Error. The command WAS sent, so this is an
        // unknown outcome, not a failure — a restart routinely outlives any budget. Saying
        // "something went wrong" here is what makes an operator click Restart again, which
        // force-clears the in-flight attempt mid-launch.
        throw new RouteError(
          `${name} was sent, but the bot service did not answer within ${Math.round(commandTimeoutMs(name) / 1000)}s. It may still be running — check the bot's state before sending it again.`,
          504,
          true,
        );
      });

    const parsed = ackSchema.safeParse(ack);
    if (!parsed.success) {
      throw new RouteError(
        `Bot service acked ${name} with something that is not { success, message? }`,
        502,
      );
    }
    if (!parsed.data.success) {
      // The gateway's own sentence — written for whoever asked, not about our internals
      throw new RouteError(ackMessage(name, parsed.data.message), 502, true);
    }
    return { ...parsed.data, message: ackMessage(name, parsed.data.message) };
  } finally {
    socket.disconnect();
  }
};
