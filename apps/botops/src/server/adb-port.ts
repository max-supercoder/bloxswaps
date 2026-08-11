import type { Bot, Prisma } from "@bloxswaps/database";
import type { DisplacedBot } from "@botops/src/types/emulator";

/**
 * Take an ip + adb port for one bot by clearing it off every other bot holding it. One emulator can
 * only answer one bot, so leaving the old row pointed at it gives two bots the same device and the
 * loser fails in a way that reads as a dead emulator rather than a double-booking.
 *
 * A single UPDATE … RETURNING, not a read-then-write: the port is claimed and released in one step,
 * so a concurrent create cannot see it free between the two. `client` is the caller's transaction
 * where there is one — a create that then fails must not leave another bot stripped of its port.
 */
export const releaseAdbPort = (
  client: Prisma.TransactionClient,
  ip: Bot["ip"],
  adbPort: NonNullable<Bot["adbPort"]>,
  keepBotId?: Bot["id"],
): Promise<DisplacedBot[]> =>
  client.bot.updateManyAndReturn({
    where: {
      ip,
      adbPort,
      ...(keepBotId ? { id: { not: keepBotId } } : {}),
    },
    data: { adbPort: null },
    select: { id: true, name: true },
  });
