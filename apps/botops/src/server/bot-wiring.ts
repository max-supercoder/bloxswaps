import type { Bot } from "@bloxswaps/database";
import type { BotWiring, EmulatorAdbProbe } from "@botops/src/types/emulator";
import { probeEmulatorAdb } from "./emulators";
import { RouteError } from "./errors";
import { getPrisma } from "./prisma";

// The write has already landed by the time this runs, so a probe that cannot be made is reported
// rather than raised — losing it in a 502 would leave the operator unsure the bot even moved.
const probeAfterWrite = async (
  ip: Bot["ip"],
  adbPort: NonNullable<Bot["adbPort"]>,
): Promise<EmulatorAdbProbe> => {
  try {
    return await probeEmulatorAdb(ip, adbPort);
  } catch (error) {
    if (!(error instanceof RouteError)) throw error;
    console.error("botops wiring probe failed", ip, adbPort, error);
    return {
      reachable: false,
      detail: error.expose
        ? error.message
        : "The bot service could not be asked — check the botops logs",
    };
  }
};

/**
 * Point a bot at another emulator. The row is written first and the probe follows, so a bot can be
 * wired to a host that is still being brought up; the probe says what is true right now instead of
 * standing between the operator and the change.
 */
export const setBotWiring = async (
  botId: Bot["id"],
  ip: Bot["ip"],
  adbPort: NonNullable<Bot["adbPort"]>,
): Promise<BotWiring> => {
  const [bot] = await getPrisma().bot.updateManyAndReturn({
    where: { id: botId },
    data: { ip, adbPort },
    select: { id: true },
  });
  if (!bot) throw new RouteError(`No bot ${botId} on the roster`, 404);

  return {
    botId: bot.id,
    ip,
    adbPort,
    probe: await probeAfterWrite(ip, adbPort),
  };
};
