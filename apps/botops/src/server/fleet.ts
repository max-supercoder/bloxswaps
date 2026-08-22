import type { BotStateSnapshot } from "@bloxswaps/common";
import { UNWIRED_BOT_IP } from "@bloxswaps/common";
import type { Bot, Prisma } from "@bloxswaps/database";
import type { BotState } from "@botops/src/types/bot-state";
import type { HostState } from "@botops/src/types/host-state";
import { RouteError } from "./errors";
import { getPrisma } from "./prisma";
import { readBotSnapshots } from "./redis";

// Only the scalars BotState renders — this runs on every 5s poll.
const ROSTER_SELECT = {
  id: true,
  name: true,
  enabled: true,
  lobbyOwner: true,
  ip: true,
  adbPort: true,
  image: true,
  placeId: true,
  linkCode: true,
} satisfies Prisma.BotSelect;

type RosterBot = Prisma.BotGetPayload<{ select: typeof ROSTER_SELECT }>;

// No host table: the label is the ip's last octet, and a dotless ip slices to the whole string
// An unwired bot parks on the loopback sentinel, which is no host at all - deriving HOST-1 from it
// puts a host on screen that does not exist and cannot be read.
const NO_HOST_LABEL = "No host";

const hostLabel = (ip: Bot["ip"]): HostState["label"] =>
  ip === UNWIRED_BOT_IP
    ? NO_HOST_LABEL
    : `HOST-${ip.slice(ip.lastIndexOf(".") + 1)}`;

const composeBotState = (
  bot: RosterBot,
  cookieCount: BotState["cookieCount"],
  snapshot: BotStateSnapshot | undefined,
): BotState => ({
  botId: bot.id,
  name: bot.name,
  image: bot.image,
  enabled: bot.enabled,
  lobbyOwner: bot.lobbyOwner,
  host: hostLabel(bot.ip),
  ip: bot.ip,
  adbPort: bot.adbPort,
  placeId: bot.placeId,
  linkCode: bot.linkCode,
  cookieCount,
  snapshot: snapshot ?? null,
});

export const readBotStates = async (): Promise<BotState[]> => {
  const prisma = getPrisma();
  const [roster, cookieCounts] = await Promise.all([
    prisma.bot.findMany({ select: ROSTER_SELECT, orderBy: { name: "asc" } }),
    prisma.botCookie.groupBy({ by: ["botId"], _count: { botId: true } }),
  ]);

  // The snapshot read is scoped to the roster, so it can only run once Postgres has answered.
  const snapshots = await readBotSnapshots(roster.map((bot) => bot.id));
  const cookiesByBot = new Map<Bot["id"], BotState["cookieCount"]>(
    cookieCounts.map((row) => [row.botId, row._count.botId]),
  );

  return roster.map((bot) =>
    // groupBy omits a bot with no cookie rows, and none on file is a real reading
    composeBotState(bot, cookiesByBot.get(bot.id) ?? 0, snapshots.get(bot.id)),
  );
};

export const readBotState = async (botId: Bot["id"]): Promise<BotState> => {
  const prisma = getPrisma();
  const [bot, cookieCount, snapshots] = await Promise.all([
    prisma.bot.findUnique({ where: { id: botId }, select: ROSTER_SELECT }),
    prisma.botCookie.count({ where: { botId } }),
    readBotSnapshots([botId]),
  ]);
  if (!bot) throw new RouteError(`No bot ${botId} on the roster`, 404);

  return composeBotState(bot, cookieCount, snapshots.get(botId));
};

export const readHostStates = async (): Promise<HostState[]> => {
  // An unwired bot parks on the loopback sentinel, which is not a host: left in, the board offers it
  // as one and every inventory and metrics read on it is an ssh to this machine.
  const hosts = await getPrisma().bot.groupBy({
    by: ["ip"],
    where: { ip: { not: UNWIRED_BOT_IP } },
    orderBy: { ip: "asc" },
  });

  return hosts.map(({ ip }) => ({ ip, label: hostLabel(ip) }));
};
