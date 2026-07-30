import type { BotCommandName } from "@botops/src/types/bot-command";

// Handlers the gateway actually registers — an unregistered command never acks, so the caller would
// sit out the whole timeout instead of failing immediately.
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

// The gateway acks only after the whole recovery: a 60s reconnect, plus a 180s emulator power-cycle
// from the third attempt. Report a failure sooner and the obvious retry kills the live attempt.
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
  // Its own wsManager.sendMessage budget is 15s — allow less and the caller cannot tell who gave up
  triggerItemDetailsSync: 30_000,
};

export const commandTimeoutMs = (name: BotCommandName) =>
  COMMAND_TIMEOUTS[name] ?? DEFAULT_COMMAND_TIMEOUT_MS;
