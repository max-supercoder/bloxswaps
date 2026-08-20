import type { BotCommandName } from "@botops/src/types/bot-command";

// An unregistered command never acks, so the caller would sit out the whole timeout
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
  "clearBotInventory",
  "syncAllBotInventories",
  "triggerItemDetailsSync",
  "getUserInventory",
  "updateItemImages",
  "restartEmulator",
  "staggeredRestart",
  "blockUserImmediately",
  "clearDelayedBlock",
  "sendUserMessage",
  "sendTradeRequest",
  "declineTrade",
  "getEmulatorInventory",
  "getHostMetrics",
  "provisionEmulator",
  "getProvisionStatus",
  "renameEmulator",
  "deleteEmulator",
  "probeEmulatorAdb",
]);

// Covers a 60s reconnect plus a 180s power-cycle — fail sooner and the obvious retry kills it
const RESTART_TIMEOUT_MS = 240_000;
const VIP_RESET_TIMEOUT_MS = 90_000;
const DEFAULT_COMMAND_TIMEOUT_MS = 15_000;
// Every emulator command is an ssh round trip whose own budget on the bot service is 120s — give
// less and a slow host reads as the console having given up on a command that then lands anyway.
const EMULATOR_SSH_TIMEOUT_MS = 150_000;

const COMMAND_TIMEOUTS: Partial<Record<BotCommandName, number>> = {
  restartBot: RESTART_TIMEOUT_MS,
  restartEmulator: RESTART_TIMEOUT_MS,
  resetVipServer: VIP_RESET_TIMEOUT_MS,
  staggeredRestart: RESTART_TIMEOUT_MS,
  getEmulatorInventory: EMULATOR_SSH_TIMEOUT_MS,
  getHostMetrics: EMULATOR_SSH_TIMEOUT_MS,
  provisionEmulator: EMULATOR_SSH_TIMEOUT_MS,
  getProvisionStatus: EMULATOR_SSH_TIMEOUT_MS,
  renameEmulator: EMULATOR_SSH_TIMEOUT_MS,
  deleteEmulator: EMULATOR_SSH_TIMEOUT_MS,
  probeEmulatorAdb: EMULATOR_SSH_TIMEOUT_MS,
  // Its own wsManager.sendMessage budget is 15s — allow less and the caller cannot tell who gave up
  triggerItemDetailsSync: 30_000,
};

export const commandTimeoutMs = (name: BotCommandName) =>
  COMMAND_TIMEOUTS[name] ?? DEFAULT_COMMAND_TIMEOUT_MS;
