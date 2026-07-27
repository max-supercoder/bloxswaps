import {
  MAX_TRADE_TIMEOUT,
  WS_HEARTBEAT_INTERVAL,
  WS_MAX_MISSED_PONGS,
} from "@bloxswaps/common";
import type { AvailabilityCell } from "@botops/src/components/ui/availability-strip";
import { AvailabilityStrip } from "@botops/src/components/ui/availability-strip";
import { KpiCard } from "@botops/src/components/ui/kpi-card";
import {
  ATTENTION_STATUSES,
  STATUS_LABELS,
  STATUS_SEVERITY,
} from "@botops/src/constants/status";
import { deriveBotStatus } from "@botops/src/lib/bot-status";
import { pluralize, secondsSince } from "@botops/src/lib/format";
import type { BotState } from "@botops/src/types/bot-state";
import type { BotStatus } from "@botops/src/types/bot-status";

// bot_trade tells us a leg is open but carries no timestamp to age it, so "Oldest 0s" would read as
// a trade that had just started rather than one we cannot time at all.
const tradeNote = (inFlight: number, ages: number[]) => {
  if (inFlight === 0) return `Nothing in flight · cap ${MAX_TRADE_TIMEOUT}s`;
  if (ages.length === 0) {
    return `Start times are not reported · cap ${MAX_TRADE_TIMEOUT}s`;
  }
  return `Oldest ${Math.max(...ages)}s · cap ${MAX_TRADE_TIMEOUT}s`;
};

// Two different silences: nobody is connected, or everybody is connected and nobody stamps a pong
const heartbeatNote = (openSockets: number, ages: number[]) => {
  if (openSockets === 0) return "No bot has an open socket";
  if (ages.length === 0) return "No bot reports the time of its last pong";
  return `Ping every ${WS_HEARTBEAT_INTERVAL / 1000}s · culled at ${WS_MAX_MISSED_PONGS} missed`;
};

export function KpiBand({ bots, now }: { bots: BotState[]; now: number }) {
  const fleet = bots.map((bot) => ({ bot, status: deriveBotStatus(bot) }));
  const count = (status: BotStatus) =>
    fleet.filter((entry) => entry.status === status).length;

  const cells: AvailabilityCell[] = fleet.map(({ bot, status }) => ({
    id: bot.botId,
    severity: STATUS_SEVERITY[status],
    title: `${bot.name} — ${STATUS_LABELS[status]}`,
  }));

  // "live" turns on a game session nothing publishes, so a bot without one is not a bot out of the
  // lobby — it is a bot we cannot place either way, and it is counted as neither. With the whole
  // fleet like that there is no ratio to give at all, and "0 / 22" would read as a dead fleet.
  const blind = count("unknown");
  const noneReadable = bots.length > 0 && blind === bots.length;
  const needsAHuman = fleet.filter((entry) =>
    ATTENTION_STATUSES.has(entry.status),
  ).length;

  const inFlight = bots.filter((bot) => bot.trade !== null).length;
  // flatMap rather than filter + map so the elapsed times come off a non-null trade and a leg with
  // no start time drops out instead of aging from zero
  const tradeAges = bots.flatMap((bot) =>
    bot.trade && bot.trade.startedAt !== null
      ? [secondsSince(bot.trade.startedAt, now)]
      : [],
  );

  // A culled socket reports no heartbeat at all, so an offline bot would drag the median to
  // whatever its last pong was rather than saying anything about the bots still talking to us.
  const openSockets = fleet.filter(({ bot }) => bot.ws.open);
  const heartbeats = openSockets
    .flatMap(({ bot }) =>
      bot.ws.lastPongAt === null ? [] : [secondsSince(bot.ws.lastPongAt, now)],
    )
    .sort((a, z) => a - z);
  // undefined when no open socket carries a pong time — a 0s median there reads as the freshest
  // fleet possible at the exact moment nothing is telling us anything, so render it as absent.
  const medianHeartbeat = heartbeats[Math.floor(heartbeats.length / 2)];

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(168px,1fr))] gap-grid">
      <KpiCard
        label="Live in lobby"
        note={
          blind === 0
            ? undefined
            : `Session not reported for ${pluralize(blind, "bot")}`
        }
        unit={noneReadable ? undefined : `/ ${bots.length}`}
        value={noneReadable ? "—" : String(count("live"))}
      >
        <AvailabilityStrip
          cells={cells}
          gapPx={2}
          label="Every bot in the fleet, one cell per bot"
          namedCells
        />
      </KpiCard>

      <KpiCard
        label="Fleet uptime · 7d"
        note="The bot snapshot holds no history, so there is nothing to average yet"
        value="—"
      />

      <KpiCard
        label="Trades in flight"
        note={tradeNote(inFlight, tradeAges)}
        unit="bots"
        value={String(inFlight)}
      />

      <KpiCard
        label="Median heartbeat"
        note={heartbeatNote(openSockets.length, heartbeats)}
        unit={medianHeartbeat === undefined ? undefined : "s"}
        value={medianHeartbeat === undefined ? "—" : String(medianHeartbeat)}
      />

      <KpiCard
        label="Needs a human"
        note={`${count("down")} offline · ${count("auth")} auth · ${count("captcha")} captcha · ${count("drift") + count("idle")} drifted · ${blind} not reported`}
        tone="danger"
        unit="bots"
        value={String(needsAHuman)}
      />
    </div>
  );
}
