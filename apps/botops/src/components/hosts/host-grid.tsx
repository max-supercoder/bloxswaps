"use client";

import { slugifyName } from "@bloxswaps/common";
import type { AvailabilityCell } from "@botops/src/components/ui/availability-strip";
import { AvailabilityStrip } from "@botops/src/components/ui/availability-strip";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { Panel } from "@botops/src/components/ui/panel";
import {
  FLEET_ERROR_MESSAGE,
  FLEET_LOADING_MESSAGE,
} from "@botops/src/constants/empty-states";
import { RDP_DEFAULT_USERNAME, RDP_PORT } from "@botops/src/constants/rdp";
import { NOT_REPORTED } from "@botops/src/constants/read-model";
import { STATUS_LABELS, STATUS_SEVERITY } from "@botops/src/constants/status";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import {
  ADMIN_ONLY_TOOLTIP,
  adminOnlyToastBody,
  canRun,
  isAdmin,
} from "@botops/src/lib/access";
import { deriveBotStatus, deriveHostStatus } from "@botops/src/lib/bot-status";
import { pluralize } from "@botops/src/lib/format";
import { describeHostImpact } from "@botops/src/lib/impact";
import { downloadRdpFile, launchRdp } from "@botops/src/lib/rdp";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { BotState } from "@botops/src/types/bot-state";
import type { HostStatus } from "@botops/src/types/bot-status";
import type { OperatorRole } from "@botops/src/types/connection";
import type { HostState } from "@botops/src/types/host-state";
import { Button, cn, Tooltip } from "@heroui/react";
import { MonitorArrowUpIcon, UserGearIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

const HOST_MARKER_LABEL: Record<HostStatus, string> = {
  live: "Every bot on this host is healthy",
  drift: "Some bots on this host need attention",
  down: "This host lost adb",
  unknown: "Nothing reports this host's state",
};

const CREDENTIAL_RDP_LABEL = "Connect with a specific username";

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

  // An `unknown` bot is in neither count — "0 / 14 healthy" off no measurement is a page-out
  const statuses = bots.map((bot) => ({ bot, status: deriveBotStatus(bot) }));
  const known = statuses.filter(({ status }) => status !== "unknown");
  const unreported = statuses.length - known.length;
  const healthy = known.filter(
    ({ status }) => status === "live" || status === "drain",
  ).length;
  const marker = deriveHostStatus(host, bots);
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
    <Panel>
      <div className="flex items-center gap-2 border-b border-separator px-pane py-[11px]">
        <span aria-hidden data-st={marker} />
        <span className="sr-only">{HOST_MARKER_LABEL[marker]}</span>
        <h2 className="text-[13px] font-bold">{host.label}</h2>
        <span className="font-mono text-[11px] text-muted">{host.ip}</span>
      </div>

      <div className="flex flex-col gap-[11px] p-pane">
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
                ? NOT_REPORTED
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

          {/* HeroUI Button takes react-aria props only, so the hover label is a Tooltip */}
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
  // One snapshot: two polls would let the hosts and their bots disagree mid-render
  const { data, error } = useFleet();
  const { data: operator } = useOperator();
  const role = operator?.role ?? "none";

  if (error && !data) return <EmptyState message={FLEET_ERROR_MESSAGE} />;
  if (!data) return <EmptyState message={FLEET_LOADING_MESSAGE} />;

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
