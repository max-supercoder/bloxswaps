import type { Bot } from "@bloxswaps/database";
import { BotTradeStatus, type Prisma } from "@bloxswaps/database";
import type {
  BotCookieState,
  BotLobbyState,
  BotState,
  BotTradeSnapshot,
  BotWsState,
} from "@botops/src/types/bot-state";
import type { HostState } from "@botops/src/types/host-state";
import { RouteError } from "./errors";
import { getPrisma } from "./prisma";
import { readBotSnapshots, readLiveBotIds, readLobbyStates } from "./redis";

// Postgres holds the roster and the open legs, Redis holds the little liveness apps/bot publishes,
// and everything else in BotState has no producer at all and stays null. See src/types/bot-state.ts
// for which field is missing why, and src/server/prisma.ts for why this app talks to Postgres.

// Only the scalars BotState renders — this runs on every 5s poll.
const ROSTER_SELECT = {
  id: true,
  name: true,
  enabled: true,
  lobbyOwner: true,
  ip: true,
  adbPort: true,
  placeId: true,
  linkCode: true,
} satisfies Prisma.BotSelect;

type RosterBot = Prisma.BotGetPayload<{ select: typeof ROSTER_SELECT }>;

// The counterparty's name is the only thing the console shows about the parent trade.
const LEG_SELECT = {
  id: true,
  trade: { select: { user: { select: { robloxUsername: true } } } },
} satisfies Prisma.BotTradeSelect;

type OpenLeg = Prisma.BotTradeGetPayload<{ select: typeof LEG_SELECT }>;

// There is no host table, so the label is derived: HOST- plus the ip's last octet. Deriving it in
// one place is what stops the fleet table, the host cards and the RDP dialog naming a host three
// ways, and using the octet rather than a position in a sorted list keeps a host's name stable when
// a new one joins. lastIndexOf returns -1 on a value with no dot, which slices to the whole string.
const hostLabel = (ip: Bot["ip"]): HostState["label"] =>
  `HOST-${ip.slice(ip.lastIndexOf(".") + 1)}`;

// startedAt is null on purpose: bot_trade has no timestamp columns, and the parent Trade stamps
// when the whole trade was created — legs run in executionOrder, so a second leg would read as
// minutes elapsed and trip the danger threshold while running perfectly.
const tradeSnapshot = (leg: OpenLeg): BotTradeSnapshot => ({
  botTradeId: leg.id,
  robloxUsername: leg.trade.user.robloxUsername,
  startedAt: null,
});

const composeBotState = (
  bot: RosterBot,
  open: BotWsState["open"],
  inRotation: BotCookieState["inRotation"],
  lobby: BotLobbyState | null,
  trade: BotTradeSnapshot | null,
): BotState => ({
  botId: bot.id,
  name: bot.name,
  enabled: bot.enabled,
  lobbyOwner: bot.lobbyOwner,
  host: hostLabel(bot.ip),
  ip: bot.ip,
  adbPort: bot.adbPort,
  placeId: bot.placeId,
  linkCode: bot.linkCode,
  ws: { open, lastPongAt: null, missedPongs: null },
  // A live bot:<id>:lobby key is the platform's own proof of a game session: apps/bot writes it from
  // the lobby check, which runs only while botState.isConnected and only after getAllLobbyPlayers
  // returns, and deletes it the moment the bot drops. So lobby presence => inGame, and its write
  // time is the freshest activity timestamp available. Which server it is in is not knowable here.
  session: lobby
    ? { inGame: true, inOwnServer: null, lastActivity: lobby.reconciledAt }
    : null,
  lobby,
  cookie: { inRotation, state: null, expiresAt: null, last401At: null },
  emulator: null,
  recovery: null,
  trade,
  budgets: null,
  lists: null,
  captcha: null,
  drain: null,
  inventorySyncedAt: null,
});

export const readBotStates = async (): Promise<BotState[]> => {
  const prisma = getPrisma();
  const [roster, cookieCounts, legs] = await Promise.all([
    prisma.bot.findMany({ select: ROSTER_SELECT, orderBy: { name: "asc" } }),
    prisma.botCookie.groupBy({ by: ["botId"], _count: { botId: true } }),
    prisma.botTrade.findMany({
      where: { status: BotTradeStatus.IN_PROGRESS },
      select: { ...LEG_SELECT, botId: true },
      orderBy: { id: "asc" },
    }),
  ]);

  // Both Redis reads are scoped to the roster, so they can only run once Postgres has answered.
  const botIds = roster.map((bot) => bot.id);
  const [live, lobbies, snapshots] = await Promise.all([
    readLiveBotIds(),
    readLobbyStates(botIds),
    readBotSnapshots(botIds),
  ]);

  const inRotationByBot = new Map<Bot["id"], BotCookieState["inRotation"]>(
    cookieCounts.map((row) => [row.botId, row._count.botId]),
  );
  const legByBot = new Map<Bot["id"], BotTradeSnapshot>();
  for (const leg of legs) {
    // A bot can hold more than one open leg; the console is about the oldest one.
    if (legByBot.has(leg.botId)) continue;
    legByBot.set(leg.botId, tradeSnapshot(leg));
  }

  return roster.map(
    (bot) =>
      snapshots.get(bot.id) ??
      composeBotState(
        bot,
        live.has(bot.id),
        // groupBy omits a bot with no cookie rows, and none in rotation is a real reading
        inRotationByBot.get(bot.id) ?? 0,
        lobbies.get(bot.id) ?? null,
        legByBot.get(bot.id) ?? null,
      ),
  );
};

export const readBotState = async (botId: Bot["id"]): Promise<BotState> => {
  const prisma = getPrisma();
  const [bot, inRotation, leg] = await Promise.all([
    prisma.bot.findUnique({ where: { id: botId }, select: ROSTER_SELECT }),
    prisma.botCookie.count({ where: { botId } }),
    prisma.botTrade.findFirst({
      where: { botId, status: BotTradeStatus.IN_PROGRESS },
      select: LEG_SELECT,
      orderBy: { id: "asc" },
    }),
  ]);
  if (!bot) throw new RouteError(`No bot ${botId} on the roster`, 404);

  const [live, lobbies, snapshots] = await Promise.all([
    readLiveBotIds(),
    readLobbyStates([botId]),
    readBotSnapshots([botId]),
  ]);

  return (
    snapshots.get(botId) ??
    composeBotState(
      bot,
      live.has(botId),
      inRotation,
      lobbies.get(botId) ?? null,
      leg ? tradeSnapshot(leg) : null,
    )
  );
};

// A host is a distinct ip on the roster. Nothing measures one — no host agent exists — so a host
// card gets its name, its bots and nothing else. cpu, ram, uptime, adb and the restart queue all
// come back null rather than 0/true/empty, which would read as a healthy idle machine.
export const readHostStates = async (): Promise<HostState[]> => {
  const hosts = await getPrisma().bot.groupBy({
    by: ["ip"],
    orderBy: { ip: "asc" },
  });

  return hosts.map(({ ip }) => ({
    ip,
    label: hostLabel(ip),
    cpuPercent: null,
    ramPercent: null,
    uptimeSeconds: null,
    adbOk: null,
    restartQueue: null,
  }));
};
