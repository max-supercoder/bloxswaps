import { EMULATOR_ADB_PORT_STRIDE } from "@bloxswaps/common";
import type { BotState } from "@botops/src/types/bot-state";
import type { EmulatorInstance } from "@botops/src/types/emulator";

// Every bot in the instance's adb block — the same block the bot service unwires when the instance
// is deleted, and nothing stops two bots sharing one
export const wiredBots = (
  instance: EmulatorInstance,
  bots: BotState[],
): BotState[] =>
  bots.filter(
    (bot) =>
      bot.adbPort !== null &&
      bot.adbPort >= instance.stablePort &&
      bot.adbPort < instance.stablePort + EMULATOR_ADB_PORT_STRIDE,
  );
