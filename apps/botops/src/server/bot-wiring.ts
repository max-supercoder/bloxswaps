import type { Bot } from "@bloxswaps/database";
import { UNWIRED_BOT_IP } from "@botops/src/constants/emulators";
import type { BotWiring, EmulatorAdbProbe } from "@botops/src/types/emulator";
import { releaseAdbPort } from "./adb-port";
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
 * Point a bot at no emulator at all. The row is the only thing that says which host and instance a bot
 * belongs to, so both fields go: clearing the port alone leaves the bot counted on a host it no longer
 * has an emulator on, which is what the fleet and the host boards read.
 *
 * `ip` is reset rather than nulled — the column is non-nullable and UNWIRED_BOT_IP is its own default,
 * so that value already means "no host owns this bot".
 */
export const clearBotWiring = async (
  botId: Bot["id"],
): Promise<Pick<Bot, "id" | "ip" | "adbPort">> => {
  const [bot] = await getPrisma().bot.updateManyAndReturn({
    where: { id: botId },
    data: { adbPort: null, ip: UNWIRED_BOT_IP },
    select: { id: true, ip: true, adbPort: true },
  });
  if (!bot) throw new RouteError(`No bot ${botId} on the roster`, 404);

  return bot;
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
  // One emulator answers one bot, so this port is taken off whoever else held it — never off this
  // bot itself, or a no-op rewire would clear the port it is being pointed at. The 404 is thrown
  // inside the transaction: after it commits, the previous holder has already lost its port.
  const { bot, displaced } = await getPrisma().$transaction(async (tx) => {
    const released = await releaseAdbPort(tx, ip, adbPort, botId);
    const [row] = await tx.bot.updateManyAndReturn({
      where: { id: botId },
      data: { ip, adbPort },
      select: { id: true },
    });
    if (!row) throw new RouteError(`No bot ${botId} on the roster`, 404);
    return { bot: row, displaced: released };
  });

  return {
    botId: bot.id,
    ip,
    adbPort,
    probe: await probeAfterWrite(ip, adbPort),
    displaced,
  };
};
