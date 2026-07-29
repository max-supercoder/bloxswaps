import type {
  BotCookieState,
  BotLobbyState,
  BotStateSnapshot,
  BotTradeSnapshot,
  BotWsState,
} from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { BotTradeStatus, type Prisma } from "@bloxswaps/database";
import type { BotState } from "@botops/src/types/bot-state";
import type { HostState } from "@botops/src/types/host-state";
import { RouteError } from "./errors";
import { getPrisma } from "./prisma";
import { readBotSnapshots, readLiveBotIds, readLobbyStates } from "./redis";

// Postgres holds the roster and the open legs, and apps/bot publishes the runtime half as the
// `bot:state:<botId>` snapshot. A bot the producer has not reached has no snapshot, so the same
// shape is derived from bots:live, bot:<id>:lobby and the open leg instead, with null for every
// field neither source can answer. See src/server/prisma.ts for why this app talks to Postgres.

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

// The fallback path: everything the console could answer before apps/bot published a snapshot —
// socket liveness from bots:live, the cookie row count from Postgres, the lobby key with its
// ttl-derived write time, and the open leg. Every other field has no source here, so it is null.
const deriveRuntime = (
  open: BotWsState["open"],
  inRotation: BotCookieState["inRotation"],
  lobby: BotLobbyState | null,
  trade: BotTradeSnapshot | null,
): BotStateSnapshot => ({
  ws: { open, lastPongAt: null, missedPongs: null },
  // An inference, not a reading: apps/bot writes bot:<id>:lobby from the lobby check, which runs
  // only while botState.isConnected and only after getAllLobbyPlayers returns, and deletes it the
  // moment the bot drops. So a live key proves a game session, and its write time is the freshest
  // activity timestamp available. Which server the bot is in is not knowable from the key at all.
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

// Precedence, in one place. The snapshot is the bot's own account of itself and wins every field it
// carries, nulls included — a null there is a measurement ("the lobby is gone", "no leg running"),
// where the same null on the derived record only ever means nobody looked:
//   ws.open — the snapshot is written by the process that owns the socket, on every delta; bots:live
//     is a 10s sweep under a 90s ttl, so it can still list a bot whose socket has closed. They
//     disagree only inside that window, and there the snapshot wins.
//   session — the derived inGame is inferred from the lobby key and its inOwnServer is always null;
//     the snapshot measures inOwnServer for real, which is what makes drift detectable at all.
//   lobby — the same producer writes both keys, so its reconciledAt supersedes the estimate
//     readLobbyStates computes from the key's remaining ttl. That estimate is lossy: it dates the
//     last write rather than the last check, and a key with no ttl left is dropped entirely.
//   cookie — the snapshot's inRotation is what the bot actually loaded, and it is the only source
//     for state, expiry and the last rejection; the derived one is a bot_cookie row count alone.
// trade is the exception: bot_trade is an independent system of record, not a second guess at the
// same one, so the two are unioned rather than overridden — an ops console must not drop a leg
// either side knows about. The snapshot's copy is preferred because only it can carry startedAt.
const resolveRuntime = (
  snapshot: BotStateSnapshot | undefined,
  derived: BotStateSnapshot,
): BotStateSnapshot =>
  snapshot ? { ...snapshot, trade: snapshot.trade ?? derived.trade } : derived;

const composeBotState = (
  bot: RosterBot,
  runtime: BotStateSnapshot,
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
  ...runtime,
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

  return roster.map((bot) =>
    composeBotState(
      bot,
      resolveRuntime(
        snapshots.get(bot.id),
        deriveRuntime(
          live.has(bot.id),
          // groupBy omits a bot with no cookie rows, and none in rotation is a real reading
          inRotationByBot.get(bot.id) ?? 0,
          lobbies.get(bot.id) ?? null,
          legByBot.get(bot.id) ?? null,
        ),
      ),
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

  return composeBotState(
    bot,
    resolveRuntime(
      snapshots.get(botId),
      deriveRuntime(
        live.has(botId),
        inRotation,
        lobbies.get(botId) ?? null,
        leg ? tradeSnapshot(leg) : null,
      ),
    ),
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
