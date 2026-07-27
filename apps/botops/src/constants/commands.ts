import type { BotCommandName } from "@botops/src/types/bot-command";

// Events the bot service actually registers today, read off apps/bot/src/modules/socketio/
// socketio.gateway.ts. Everything in BotCommandName that is NOT in here comes from
// ARCHITECTURE.md's "to add" table: the gateway never registers a handler, so the ack callback is
// never invoked and the caller would sit out the whole timeout before a generic error. Rejecting
// them up front turns a 90-second hang into an immediate, accurate message.
export const IMPLEMENTED_COMMANDS: ReadonlySet<BotCommandName> = new Set([
  "restartBot",
  "resetVipServer",
  "getLobbyPlayerStatuses",
  "clearLobby",
  "clearBlocklist",
  "clearAllBlocklists",
  "cleanupBot",
  "cleanupAllBots",
  "getBotInventory",
  "syncBotInventory",
  "syncAllBotInventories",
  "triggerItemDetailsSync",
  "getUserInventory",
  "updateItemImages",
]);

// A restart is not a request-response — the gateway awaits the whole recovery before it acks:
// cookie validation, VIP joinability, adb force-stop, a 3s settle, adb root, am start, the Lua push,
// then waitForConnection bounded by BOT_CONNECTION_TIMEOUT_DURATION (60s). From the third attempt it
// also power-cycles the emulator under EMULATOR_RESTART_TIMEOUT_MS (180s). 240s covers the worst
// path with headroom; anything less reports a failure while the restart is still running, and the
// obvious retry force-clears the in-flight attempt mid-launch.
const RESTART_TIMEOUT_MS = 240_000;

// resetVipServer creates a server through Roblox's API and waits for it to become joinable
const VIP_RESET_TIMEOUT_MS = 90_000;

// The sweeps ack on acceptance and the reads answer in a couple of seconds
const DEFAULT_COMMAND_TIMEOUT_MS = 15_000;

const COMMAND_TIMEOUTS: Partial<Record<BotCommandName, number>> = {
  restartBot: RESTART_TIMEOUT_MS,
  restartEmulator: RESTART_TIMEOUT_MS,
  resetVipServer: VIP_RESET_TIMEOUT_MS,
  staggeredRestart: RESTART_TIMEOUT_MS,
  // Its own internal wsManager.sendMessage budget is 15s, so the client has to allow more than that
  // or the two race and the caller cannot tell which one gave up.
  triggerItemDetailsSync: 30_000,
};

export const commandTimeoutMs = (name: BotCommandName) =>
  COMMAND_TIMEOUTS[name] ?? DEFAULT_COMMAND_TIMEOUT_MS;
