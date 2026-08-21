import { MAX_EMULATOR_INDEX } from "@bloxswaps/common";
import { env } from "@botops/env.mts";
import {
  commandTimeoutMs,
  IMPLEMENTED_COMMANDS,
} from "@botops/src/constants/commands";
import {
  ANDROID_ID_PATTERN,
  EMULATOR_NAME_PATTERN,
  JOB_ID_PATTERN,
  MAX_PROVISION_NAMES,
} from "@botops/src/constants/emulators";
import { OPERATOR_MESSAGE_TYPES } from "@botops/src/constants/lobby";
import type {
  BotCommand,
  BotCommandAck,
  BotCommandName,
} from "@botops/src/types/bot-command";
import type { ProvisionIdentity } from "@botops/src/types/emulator";
import { io } from "socket.io-client";
import { z } from "zod";
import { RouteError } from "./errors";

// The connect handshake is a round trip, not a recovery — it fails fast or not at all.
const CONNECT_TIMEOUT_MS = 15_000;

// These register their ack callback as the FIRST socket argument, so they take no payload at all.
const CALLBACK_FIRST_COMMANDS: BotCommandName[] = [
  "syncAllBotInventories",
  "updateItemImages",
];

export const botIdSchema = z.string().min(1);

// The emulator fields, exported because the emulator routes take the same values in their own
// bodies and neither surface may be the looser of the two — every one of them ends up in an ssh
// argument on the bot service.
export const hostIpSchema = z.string().ip({ version: "v4" });
export const instanceIndexSchema = z
  .number()
  .int()
  .min(0)
  .max(MAX_EMULATOR_INDEX);
export const emulatorNameSchema = z
  .string()
  .regex(
    EMULATOR_NAME_PATTERN,
    "must be 1-32 letters, digits, dashes or underscores",
  );
export const androidIdSchema = z
  .string()
  .regex(ANDROID_ID_PATTERN, "must be 16 hex digits");
export const jobIdSchema = z
  .string()
  .regex(JOB_ID_PATTERN, "must be letters, digits or dashes");
export const adbPortSchema = z.number().int().min(1024).max(65535);

// Every field is written into the guest, so a blank one is a clone wearing whoever held the index
// before it. The console only ever fills this from a bot_identity row.
const provisionIdentitySchema = z.object({
  botId: botIdSchema,
  androidId: androidIdSchema,
  phoneBrand: z.string().min(1),
  phoneModel: z.string().min(1),
  phoneMiit: z.string().min(1),
  phoneImei: z.string().min(1),
}) satisfies z.ZodType<ProvisionIdentity>;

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
  // The gateway rejects these without a botId — requiring it here makes an omission a 400, not a 502
  withRequiredSweepTarget("clearBlocklist"),
  z.object({
    name: z.literal("clearAllBlocklists"),
    unblockBanned: z.boolean().optional(),
  }),
  withRequiredSweepTarget("cleanupBot"),
  z.object({ name: z.literal("cleanupAllBots") }),
  withBotId("getBotInventory"),
  withBotId("syncBotInventory"),
  withBotId("clearBotInventory"),
  z.object({ name: z.literal("syncAllBotInventories") }),
  withOptionalBotId("triggerItemDetailsSync"),
  z.object({ name: z.literal("updateItemImages") }),
  z.object({ name: z.literal("getUserInventory"), userId: z.string().min(1) }),
  withBotId("restartEmulator"),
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
  z.object({ name: z.literal("getEmulatorInventory"), ip: hostIpSchema }),
  z.object({ name: z.literal("getHostMetrics"), ip: hostIpSchema }),
  z.object({
    name: z.literal("provisionEmulator"),
    ip: hostIpSchema,
    names: z.array(emulatorNameSchema).min(1).max(MAX_PROVISION_NAMES),
    identities: z
      .array(provisionIdentitySchema)
      .min(1)
      .max(MAX_PROVISION_NAMES),
    template: instanceIndexSchema.optional(),
  }),
  z.object({
    name: z.literal("getProvisionStatus"),
    ip: hostIpSchema,
    jobId: jobIdSchema,
  }),
  z.object({
    name: z.literal("renameEmulator"),
    ip: hostIpSchema,
    index: instanceIndexSchema,
    emulatorName: emulatorNameSchema,
  }),
  z.object({
    name: z.literal("deleteEmulator"),
    ip: hostIpSchema,
    index: instanceIndexSchema,
    emulatorName: emulatorNameSchema,
  }),
  z.object({
    name: z.literal("probeEmulatorAdb"),
    ip: hostIpSchema,
    adbPort: adbPortSchema,
  }),
]);

// The gateway takes the emulator's name as `name`, which is already this union's discriminant, so
// it travels as emulatorName and is put back here — the one place a command becomes a payload.
const wirePayload = (command: BotCommand): Record<string, unknown> => {
  if (command.name === "renameEmulator" || command.name === "deleteEmulator") {
    const { ip, index, emulatorName } = command;
    return { ip, index, name: emulatorName };
  }
  const { name, ...payload } = command;
  return payload;
};

// `message` is optional: five handlers ack with `data`/`results` instead, and requiring it 502s them
const ackSchema = z
  .object({ success: z.boolean(), message: z.string().optional() })
  .passthrough();

const ackMessage = (
  name: BotCommandName,
  message: BotCommandAck["message"] | undefined,
) => message ?? `${name} completed`;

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

  const { name } = command;

  if (!IMPLEMENTED_COMMANDS.has(name)) {
    throw new RouteError(
      `The bot service does not expose ${name} yet, so nothing was sent. It is one of the events ARCHITECTURE.md lists as still to add.`,
      501,
      true,
    );
  }

  const socket = io(BOT_SOCKETIO_URL, {
    path: "/socket.io/",
    // socket.io-client gives up after the first transport unless tryAllTransports is set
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
          new RouteError(
            `Could not reach the bot service to send the command: ${error.message}`,
            502,
            true,
          ),
        ),
      );
    });

    const args = CALLBACK_FIRST_COMMANDS.includes(name)
      ? []
      : [wirePayload(command)];
    const ack = await socket
      .timeout(commandTimeoutMs(name))
      .emitWithAck(name, ...args)
      .catch(() => {
        // The command was sent, so a timeout is an unknown outcome rather than a failure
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
