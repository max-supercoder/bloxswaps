import {
  MAX_TRADE_TIMEOUT,
  WS_HEARTBEAT_INTERVAL,
  WS_MAX_MISSED_PONGS,
} from "@bloxswaps/common";
import type { AvailabilityCell } from "@botops/src/components/ui/availability-strip";
import { AvailabilityStrip } from "@botops/src/components/ui/availability-strip";
import { KpiCard } from "@botops/src/components/ui/kpi-card";
import { STATUS_LABELS, STATUS_SEVERITY } from "@botops/src/constants/status";
import { deriveBotStatus, needsAttention } from "@botops/src/lib/bot-status";
import { pluralize, secondsSince } from "@botops/src/lib/format";
import type { BotState } from "@botops/src/types/bot-state";
import type { BotStatus } from "@botops/src/types/bot-status";

// A leg can be open with no start time — "Oldest 0s" would read as freshly started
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

  // A bot with no session is counted as neither — a whole fleet like that has no ratio at all
  const blind = count("unknown");
  const noneReadable = bots.length > 0 && blind === bots.length;
  const attention = fleet.filter((entry) =>
    needsAttention(entry.bot, entry.status),
  );
  // Counted off the same filtered set as the headline, or the note contradicts the number above it
  const attentionCount = (status: BotStatus) =>
    attention.filter((entry) => entry.status === status).length;

  const inFlight = bots.filter((bot) => bot.snapshot?.trade).length;
  // flatMap so a leg with no start time drops out instead of aging from zero
  const tradeAges = bots.flatMap((bot) => {
    const startedAt = bot.snapshot?.trade?.startedAt ?? null;
    return startedAt === null ? [] : [secondsSince(startedAt, now)];
  });

  // Open sockets only — an offline bot's last pong would drag the median
  const openSockets = fleet.filter(({ bot }) => bot.snapshot?.ws.open);
  const heartbeats = openSockets
    .flatMap(({ bot }) => {
      const lastPongAt = bot.snapshot?.ws.lastPongAt ?? null;
      return lastPongAt === null ? [] : [secondsSince(lastPongAt, now)];
    })
    .sort((a, z) => a - z);
  // undefined when no open socket carries a pong time — a 0s median would read as the freshest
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
        note={`${attentionCount("down")} offline · ${attentionCount("drift") + attentionCount("idle")} drifted · ${blind} not reported`}
        tone="danger"
        unit="bots"
        value={String(attention.length)}
      />
    </div>
  );
}
