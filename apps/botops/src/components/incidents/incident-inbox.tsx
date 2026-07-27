"use client";

import { EmptyState } from "@botops/src/components/ui/empty-state";
import { StatusMarker } from "@botops/src/components/ui/status-marker";
import {
  FLEET_ERROR_MESSAGE,
  FLEET_LOADING_MESSAGE,
} from "@botops/src/constants/empty-states";
import { ROUTES } from "@botops/src/constants/nav";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import {
  botsNeedingAttention,
  deriveBotStatus,
} from "@botops/src/lib/bot-status";
import { diagnose } from "@botops/src/lib/diagnosis";
import { formatAge, pluralize, secondsSince } from "@botops/src/lib/format";
import { useFeedStore } from "@botops/src/stores/feed";
import { useIncidentsStore } from "@botops/src/stores/incidents";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { BotState } from "@botops/src/types/bot-state";
import type { BotStatus } from "@botops/src/types/bot-status";
import type { HostState } from "@botops/src/types/host-state";
import { cn } from "@heroui/react";
import Link from "next/link";

// The design truncates the diagnosis paragraph so a row stays one glance, not one read
const EXPLANATION_LIMIT = 150;

// A bot can outlive its host record, and diagnose() needs one either way. Nothing is known about a
// host we have no row for, so every field stays null rather than becoming a stand-in the diagnosis
// would read back as a measurement.
const UNKNOWN_HOST = {
  cpuPercent: null,
  ramPercent: null,
  uptimeSeconds: null,
  adbOk: null,
  restartQueue: null,
} satisfies Omit<HostState, "ip" | "label">;

// The 6px spine. Tailwind never sees `bg-${STATUS_TOKEN[status]}`, so the ladder is spelled out.
// `unknown` is here for exhaustiveness only — ATTENTION_STATUSES excludes it, so it never reaches
// a row, and a bot we cannot read is never an incident.
const SPINE_CLASS: Record<BotStatus, string> = {
  live: "bg-success",
  drift: "bg-warning",
  idle: "bg-info",
  captcha: "bg-warning",
  auth: "bg-danger",
  down: "bg-danger",
  drain: "bg-muted",
  unknown: "bg-muted",
};

const ROW_BUTTON =
  "flex h-7 items-center rounded-[7px] border border-border bg-surface px-2.5 text-[11.5px] transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]";

// When the status itself started. Only a down bot has a closed socket, so for the other four
// attention statuses the heartbeat is seconds old however long the bot has been stuck — it would
// render as a constant. Every branch is null today: the pong handler stamps no time, bot_cookie has
// no 401 column, no captcha flag exists and the session is never published. The row prints "—"
// rather than dating an incident to the moment we happened to look at it.
const incidentStartedAt = (bot: BotState, status: BotStatus): number | null => {
  if (status === "down") return bot.ws.lastPongAt;
  if (status === "auth") return bot.cookie.last401At;
  if (status === "captcha") return null;
  return bot.session?.lastActivity ?? null;
};

interface Incident {
  bot: BotState;
  status: BotStatus;
  headline: string;
  explanation: string;
  ageSeconds: number | null;
  owner: string;
}

function IncidentRow({
  incident,
  onAcknowledge,
}: {
  incident: Incident;
  onAcknowledge: () => void;
}) {
  return (
    <section className="grid grid-cols-[6px_1fr] overflow-hidden rounded-lg border border-border bg-overlay">
      <div aria-hidden className={SPINE_CLASS[incident.status]} />

      <div className="flex flex-wrap items-center gap-3 px-pane py-3">
        <div className="flex w-[100px] flex-none items-center text-[11.5px]">
          <StatusMarker status={incident.status} />
        </div>

        <div className="min-w-[200px] flex-1">
          <div className="font-bold text-[12.5px]">
            {incident.bot.name} — {incident.headline}
          </div>
          <p className="mt-[3px] text-[11.5px] text-muted leading-[1.5]">
            {incident.explanation}
          </p>
        </div>

        <div className="flex min-w-[92px] flex-col gap-0.5 text-[10.5px] text-muted tabular-nums">
          <span>
            {incident.ageSeconds === null
              ? "—"
              : formatAge(incident.ageSeconds)}
          </span>
          <span>{incident.owner}</span>
        </div>

        <div className="flex gap-1.5">
          <Link
            className={cn(ROW_BUTTON, "text-foreground")}
            data-btn
            href={ROUTES.bot(incident.bot.botId)}
          >
            Open bot
          </Link>
          <button
            className={cn(ROW_BUTTON, "text-muted")}
            data-btn
            onClick={onAcknowledge}
            type="button"
          >
            Acknowledge
          </button>
        </div>
      </div>
    </section>
  );
}

export function IncidentInbox() {
  const { data, isPending } = useFleet();
  const now = useFeedStore((state) => state.lastGoodAt);
  const acknowledged = useIncidentsStore((state) => state.acknowledged);
  const acknowledge = useIncidentsStore((state) => state.acknowledge);
  const pushToast = useOverlaysStore((state) => state.pushToast);

  const bots = data?.bots ?? [];
  // An unreadable bot is deliberately not an incident, but an inbox that went quiet about it would
  // read as "the fleet is fine" — the empty state names them instead.
  const unreadable = bots.filter(
    (bot) => deriveBotStatus(bot) === "unknown",
  ).length;
  const hostsByIp = new Map<HostState["ip"], HostState>(
    (data?.hosts ?? []).map((host) => [host.ip, host]),
  );

  const incidents: Incident[] = botsNeedingAttention(bots)
    .map((bot) => ({ bot, status: deriveBotStatus(bot) }))
    .filter(({ bot, status }) => acknowledged.get(bot.botId) !== status)
    .map(({ bot, status }) => {
      const host = hostsByIp.get(bot.ip) ?? {
        ...UNKNOWN_HOST,
        ip: bot.ip,
        label: bot.host,
      };
      const { headline, explanation } = diagnose(bot, host, bots, now);
      const startedAt = incidentStartedAt(bot, status);

      return {
        bot,
        status,
        headline,
        explanation:
          explanation.length > EXPLANATION_LIMIT
            ? `${explanation.slice(0, EXPLANATION_LIMIT)}…`
            : explanation,
        ageSeconds: startedAt === null ? null : secondsSince(startedAt, now),
        // Nothing automatic clears an offline host or a captcha gate — a human has to. Everything
        // else is already being worked by the reconnect loop.
        owner:
          status === "down" || status === "captcha"
            ? "unassigned"
            : "auto-recovery",
      };
    });

  if (isPending) return <EmptyState message={FLEET_LOADING_MESSAGE} />;
  if (!data) return <EmptyState message={FLEET_ERROR_MESSAGE} />;
  if (incidents.length === 0)
    return (
      <EmptyState
        message={
          unreadable === 0
            ? "Nothing needs a human right now."
            : `Nothing we can read needs a human. ${pluralize(unreadable, "bot")} report no state at all, so this inbox cannot speak for them.`
        }
      />
    );

  return (
    <div className="flex flex-col gap-2">
      {incidents.map((incident) => (
        <IncidentRow
          key={incident.bot.botId}
          incident={incident}
          onAcknowledge={() => {
            acknowledge(incident.bot.botId, incident.status);
            pushToast({
              tone: "info",
              title: "Acknowledged",
              body: `${incident.bot.name} stays out of the inbox until it changes state`,
            });
          }}
        />
      ))}
    </div>
  );
}
