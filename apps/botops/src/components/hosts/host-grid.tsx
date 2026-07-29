"use client";

import {
  EMULATOR_RESTART_TIMEOUT_MS,
  MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST,
  slugifyName,
} from "@bloxswaps/common";
import type { AvailabilityCell } from "@botops/src/components/ui/availability-strip";
import { AvailabilityStrip } from "@botops/src/components/ui/availability-strip";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { Panel } from "@botops/src/components/ui/panel";
import {
  FLEET_ERROR_MESSAGE,
  FLEET_LOADING_MESSAGE,
} from "@botops/src/constants/empty-states";
import {
  HOST_CPU_DANGER_PERCENT,
  HOST_CPU_WARNING_PERCENT,
} from "@botops/src/constants/hosts";
import { RDP_DEFAULT_USERNAME, RDP_PORT } from "@botops/src/constants/rdp";
import {
  ATTENTION_STATUSES,
  STATUS_LABELS,
  STATUS_SEVERITY,
} from "@botops/src/constants/status";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import {
  ADMIN_ONLY_TOOLTIP,
  adminOnlyToastBody,
  canRun,
  isAdmin,
} from "@botops/src/lib/access";
import { deriveBotStatus } from "@botops/src/lib/bot-status";
import {
  formatDuration,
  formatPercent,
  pluralize,
} from "@botops/src/lib/format";
import { describeHostImpact } from "@botops/src/lib/impact";
import { downloadRdpFile, launchRdp } from "@botops/src/lib/rdp";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { BotState } from "@botops/src/types/bot-state";
import type { BotStatus } from "@botops/src/types/bot-status";
import type { OperatorRole } from "@botops/src/types/connection";
import type { HostState } from "@botops/src/types/host-state";
import { Button, cn, Tooltip } from "@heroui/react";
import {
  MonitorArrowUpIcon,
  PlugsConnectedIcon,
  PlugsIcon,
  QuestionIcon,
  UserGearIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";

// The card marker borrows four of the bot glyph shapes but none of their copy — "Live in lobby"
// says nothing about a host, so the accessible name is written for a host here.
type HostMarker = Extract<BotStatus, "live" | "drift" | "down" | "unknown">;

const HOST_MARKER_LABEL: Record<HostMarker, string> = {
  live: "Every bot on this host is healthy",
  drift: "Some bots on this host need attention",
  down: "This host lost adb",
  unknown: "Nothing reports this host's state",
};

// Names the icon-only button that opens the RDP dialog instead of launching straight into the host
const CREDENTIAL_RDP_LABEL = "Connect with a specific username";

// `unknown` is what an operator gets today: no host agent measures adb, and a bot's status turns on
// a session nothing publishes. A card claiming every bot is healthy off that is the worst reading
// on the screen, so a single unread bot — or an unread host — drops the whole card to no signal.
const markerFor = (
  adbOk: HostState["adbOk"],
  needingAttention: number,
  unreported: number,
): HostMarker => {
  if (adbOk === false) return "down";
  if (needingAttention > 0) return "drift";
  if (adbOk === null || unreported > 0) return "unknown";
  return "live";
};

// CPU is the only tinted metric — RAM and uptime stay at foreground weight. No reading, no tint.
const cpuInk = (cpuPercent: HostState["cpuPercent"]) => {
  if (cpuPercent === null) return undefined;
  if (cpuPercent > HOST_CPU_DANGER_PERCENT) return "text-danger";
  if (cpuPercent > HOST_CPU_WARNING_PERCENT) return "text-warning";
  return "text-foreground";
};

// Nothing publishes a host's restart queue, so "queue empty" would be a claim, not a reading
const restartNote = (queue: HostState["restartQueue"]) => {
  if (queue === null)
    return `Restart queue not reported, so we cannot tell you whether a bot here is power-cycling. Cold boot takes 30–90s, budgeted at ${EMULATOR_RESTART_TIMEOUT_MS / 1000}s.`;
  if (queue.running)
    return `Restart queue: 1 running, cap is ${MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST} per host — the rest wait.`;
  return `Restart queue empty · cold boot takes 30–90s, budgeted at ${EMULATOR_RESTART_TIMEOUT_MS / 1000}s.`;
};

interface HostMetricProps {
  label: string;
  // null when the host publishes nothing for this metric — rendered as absent, never as a zero
  value: string | null;
  ink?: string;
}

function HostMetric({ label, value, ink }: HostMetricProps) {
  return (
    <div>
      <div className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-muted">
        {label}
      </div>
      <div className="flex h-[19px] items-baseline">
        {value === null ? (
          <span className="text-[11px] font-semibold text-muted">
            Not reported
          </span>
        ) : (
          <span className={cn("text-[15px] font-bold tabular-nums", ink)}>
            {value}
          </span>
        )}
      </div>
    </div>
  );
}

// adbOk is null until a host agent publishes one. "adb reachable" off no measurement is the claim
// that sends an operator to the wrong host, so the third state is drawn as its own row rather than
// folded into either half of the pair.
function AdbRow({ adbOk }: { adbOk: HostState["adbOk"] }) {
  if (adbOk === null) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-2">
        <QuestionIcon className="flex-none text-muted" size={15} />
        <span className="text-[11.5px] font-semibold text-muted">
          adb state not reported
        </span>
        <span className="text-[10.5px] text-muted">
          no host agent polls it yet
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md border px-2.5 py-2",
        adbOk && "border-border bg-surface",
        !adbOk &&
          "border-[color:color-mix(in_oklab,var(--danger)_40%,var(--border))] bg-[color:color-mix(in_oklab,var(--danger)_10%,var(--surface))]",
      )}
    >
      {adbOk ? (
        <PlugsConnectedIcon className="flex-none text-success" size={15} />
      ) : (
        <PlugsIcon className="flex-none text-danger" size={15} />
      )}
      <span
        className={cn(
          "text-[11.5px] font-semibold",
          adbOk && "text-success",
          !adbOk && "text-danger",
        )}
      >
        {adbOk ? "adb reachable" : "adb unreachable"}
      </span>
      <span className="text-[10.5px] text-muted">
        {adbOk
          ? "polled on every reconnect"
          : "wrapper returned ADB_REMOTE_DISABLED"}
      </span>
    </div>
  );
}

// A denied control stays visible and disabled, so a moderator knows at a glance whether they can fix
// the host or have to page someone.
function AdminGate({
  gated,
  children,
}: {
  gated: boolean;
  children: ReactNode;
}) {
  if (!gated) return children;

  return (
    <Tooltip delay={0}>
      {children}
      <Tooltip.Content>{ADMIN_ONLY_TOOLTIP}</Tooltip.Content>
    </Tooltip>
  );
}

interface HostCardProps {
  host: HostState;
  bots: BotState[];
  role: OperatorRole;
}

function HostCard({ host, bots, role }: HostCardProps) {
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const openRdp = useOverlaysStore((state) => state.openRdp);
  const pushToast = useOverlaysStore((state) => state.pushToast);
  const runCommand = useRunCommand();

  // An `unknown` bot is neither healthy nor a problem, so it stays out of both counts instead of
  // landing in the wrong one — "0 / 14 healthy" off a session nobody measured is a page-out.
  const statuses = bots.map((bot) => ({ bot, status: deriveBotStatus(bot) }));
  const known = statuses.filter(({ status }) => status !== "unknown");
  const unreported = statuses.length - known.length;
  const healthy = known.filter(
    ({ status }) => status === "live" || status === "drain",
  ).length;
  const marker = markerFor(
    host.adbOk,
    known.filter(({ status }) => ATTENTION_STATUSES.has(status)).length,
    unreported,
  );
  const cells: AvailabilityCell[] = statuses.map(({ bot, status }) => ({
    id: bot.botId,
    severity: STATUS_SEVERITY[status],
    title: `${bot.name} — ${STATUS_LABELS[status]}`,
  }));

  const address = `${host.ip}:${RDP_PORT}`;
  const rdpGated = !isAdmin(role);
  const restartGated = !canRun(role, "staggeredRestart");

  const connect = () => {
    if (rdpGated) {
      pushToast({
        tone: "warning",
        title: ADMIN_ONLY_TOOLTIP,
        body: adminOnlyToastBody("Opening a host session"),
      });
      return;
    }

    launchRdp(host, RDP_DEFAULT_USERNAME, () => {
      downloadRdpFile(host, RDP_DEFAULT_USERNAME);
      pushToast({
        tone: "info",
        title: "Remote Desktop did not open?",
        body: `We have downloaded ${slugifyName(host.label)}.rdp — open it to connect. Windows only claims rdp: links once a Remote Desktop client app is installed.`,
      });
    });
    pushToast({
      tone: "success",
      title: `Handing ${host.label} to Remote Desktop`,
      body: `${address} as ${RDP_DEFAULT_USERNAME} — Remote Desktop takes the password`,
    });
  };

  const restartBots = () => {
    if (restartGated) {
      pushToast({
        tone: "warning",
        title: ADMIN_ONLY_TOOLTIP,
        body: adminOnlyToastBody("Restarting the bots on a host"),
      });
      return;
    }

    openConfirm({
      title: `Restart every bot on ${host.label}`,
      sub: "Each emulator power-cycles in turn and rejoins on its own. Nothing else on the host is touched.",
      cta: "Restart its bots",
      impacts: describeHostImpact(host, bots),
      onRun: () =>
        runCommand.mutate({
          name: "staggeredRestart",
          botIds: bots.map((bot) => bot.botId),
        }),
    });
  };

  return (
    <Panel
      className={cn(
        host.adbOk === false &&
          "border-[color:color-mix(in_oklab,var(--danger)_34%,var(--border))]",
      )}
    >
      <div className="flex items-center gap-2 border-b border-separator px-pane py-[11px]">
        <span aria-hidden data-st={marker} />
        <span className="sr-only">{HOST_MARKER_LABEL[marker]}</span>
        <h2 className="text-[13px] font-bold">{host.label}</h2>
        <span className="font-mono text-[11px] text-muted">{host.ip}</span>
      </div>

      <div className="flex flex-col gap-[11px] p-pane">
        {/* No host agent publishes host:state:<ip> yet, so all three arrive null. A 0% CPU reading
            on a live host is a lie an operator would act on — show it as absent. */}
        <div className="grid grid-cols-3 gap-2">
          <HostMetric
            ink={cpuInk(host.cpuPercent)}
            label="CPU"
            value={
              host.cpuPercent === null ? null : formatPercent(host.cpuPercent)
            }
          />
          <HostMetric
            label="RAM"
            value={
              host.ramPercent === null ? null : formatPercent(host.ramPercent)
            }
          />
          <HostMetric
            label="Uptime"
            value={
              host.uptimeSeconds === null
                ? null
                : formatDuration(host.uptimeSeconds)
            }
          />
        </div>

        <AdbRow adbOk={host.adbOk} />

        <div>
          <div className="flex items-baseline gap-2 text-[11px]">
            <span className="text-muted">Bots healthy</span>
            <span
              className={cn(
                "ml-auto font-semibold tabular-nums",
                known.length === 0 && "font-normal text-muted",
              )}
            >
              {known.length === 0
                ? "Not reported"
                : `${healthy} / ${known.length}`}
            </span>
          </div>
          {unreported > 0 && known.length > 0 && (
            <p className="mt-1 text-[10.5px] text-muted">
              {pluralize(unreported, "bot")} here report no state, so neither
              number counts them.
            </p>
          )}
          <div className="mt-1.5">
            <AvailabilityStrip
              cells={cells}
              label={`Every bot on ${host.label}, one cell per bot`}
              namedCells
            />
          </div>
        </div>

        <p className="text-[11px] leading-[1.5] text-muted">
          {restartNote(host.restartQueue)}
        </p>

        <div className="flex gap-1.5">
          <AdminGate gated={rdpGated}>
            <Button
              aria-disabled={rdpGated}
              className={cn(rdpGated && "opacity-50")}
              onPress={connect}
              size="sm"
              variant="primary"
            >
              <MonitorArrowUpIcon size={14} />
              RDP into host
            </Button>
          </AdminGate>

          {/* HeroUI's Button forwards react-aria props only, so the hover label is a Tooltip rather
              than a native title — same affordance, and it reaches keyboard focus too. */}
          <Tooltip delay={0}>
            <Button
              aria-label={CREDENTIAL_RDP_LABEL}
              isIconOnly
              onPress={() => openRdp(host)}
              size="sm"
              variant="secondary"
            >
              <UserGearIcon size={14} />
            </Button>
            <Tooltip.Content>{CREDENTIAL_RDP_LABEL}</Tooltip.Content>
          </Tooltip>

          <AdminGate gated={restartGated}>
            <Button
              aria-disabled={restartGated}
              className={cn(restartGated && "opacity-50")}
              onPress={restartBots}
              size="sm"
              variant="secondary"
            >
              Restart its bots
            </Button>
          </AdminGate>
        </div>
      </div>
    </Panel>
  );
}

export function HostGrid() {
  // The fleet payload carries hosts and bots in one snapshot — the cards count bot health per host,
  // and two separate polls would let the two halves disagree mid-render.
  const { data, error } = useFleet();
  const { data: operator } = useOperator();
  const role = operator?.role ?? "none";

  // A failed poll leaves the last good snapshot in the cache — keep showing it rather than blanking
  if (error && !data) return <EmptyState message={FLEET_ERROR_MESSAGE} />;
  if (!data) return <EmptyState message={FLEET_LOADING_MESSAGE} />;

  // A host is a distinct ip on the bot roster, so an empty grid means an empty roster
  if (data.hosts.length === 0) {
    return (
      <EmptyState message="No bot is on the roster, so there is no host to show." />
    );
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-grid">
      {data.hosts.map((host) => (
        <HostCard
          bots={data.bots.filter((bot) => bot.ip === host.ip)}
          host={host}
          key={host.ip}
          role={role}
        />
      ))}
    </div>
  );
}
