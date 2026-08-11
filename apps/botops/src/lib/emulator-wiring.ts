import type { BotState } from "@botops/src/types/bot-state";
import type { EmulatorInstance } from "@botops/src/types/emulator";

/**
 * The bot pointed at an instance, or null. A bot may sit on the live port instead of the stable one
 * — that is a wiring worth seeing rather than hiding, so both count as wired. The bot service runs
 * the same check against the whole adb block before it will delete anything.
 */
export const wiredBot = (
  instance: EmulatorInstance,
  bots: BotState[],
): BotState | null =>
  bots.find(
    (bot) =>
      bot.adbPort !== null &&
      (bot.adbPort === instance.stablePort ||
        bot.adbPort === instance.livePort),
  ) ?? null;
