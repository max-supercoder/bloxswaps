"use client";

import type { Bot } from "@bloxswaps/database";
import { CreateBotDialog } from "@botops/src/components/emulators/create-bot-dialog";
import { HostBoard } from "@botops/src/components/emulators/host-board";
import { HostGrid } from "@botops/src/components/hosts/host-grid";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { FilterChip } from "@botops/src/components/ui/filter-chip";
import { Panel } from "@botops/src/components/ui/panel";
import {
  FLEET_ERROR_MESSAGE,
  FLEET_LOADING_MESSAGE,
} from "@botops/src/constants/empty-states";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import { ADMIN_ONLY_TOOLTIP, isAdmin } from "@botops/src/lib/access";
import { useJobsStore } from "@botops/src/stores/jobs";
import { Button, Tooltip } from "@heroui/react";
import { UserPlusIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

export function EmulatorsScreen() {
  // The roster is the only thing that knows a host exists — there is no host table
  const { data, error } = useFleet();
  const { data: operator } = useOperator();
  const [selectedIp, setSelectedIp] = useState<Bot["ip"] | null>(null);
  // A provision runs for minutes, so the job being followed outlives this mount — and a refresh
  const followed = useJobsStore((state) => state.followed);
  const follow = useJobsStore((state) => state.follow);
  const [creating, setCreating] = useState(false);

  // See the store: the persisted job lands after the first client render, not before it
  useEffect(() => {
    useJobsStore.persist.rehydrate();
  }, []);
  const admin = isAdmin(operator?.role ?? "none");

  if (error && !data) return <EmptyState message={FLEET_ERROR_MESSAGE} />;
  if (!data) return <EmptyState message={FLEET_LOADING_MESSAGE} />;

  const [firstHost] = data.hosts;
  if (!firstHost) {
    return (
      <div className="flex flex-col gap-3">
        <EmptyState message="No bot is on the roster, so there is no emulator host to read.">
          {admin && (
            <Button
              onPress={() => setCreating(true)}
              size="sm"
              variant="primary"
            >
              Create the first bot
            </Button>
          )}
        </EmptyState>
        {creating && (
          <CreateBotDialog hosts={[]} onClose={() => setCreating(false)} />
        )}
      </div>
    );
  }

  const host =
    data.hosts.find((candidate) => candidate.ip === selectedIp) ?? firstHost;

  return (
    <div className="flex flex-col gap-3">
      {/* The hosts these emulators run on. Same useFleet snapshot as the board below, so the two
          can never disagree mid-render. */}
      <HostGrid />

      <div className="flex flex-wrap items-center gap-2">
        {data.hosts.map((entry) => (
          <FilterChip
            key={entry.ip}
            active={entry.ip === host.ip}
            count={data.bots.filter((bot) => bot.ip === entry.ip).length}
            label={entry.label}
            onSelect={() => setSelectedIp(entry.ip)}
          />
        ))}
        <span className="ms-auto text-[11px] text-muted">
          <span className="font-mono">{host.ip}</span> · each count is the bots
          on that host, not its emulators
        </span>
        <Tooltip delay={0}>
          <Button
            isDisabled={!admin}
            className="h-7 px-2.5 text-[11.5px]"
            variant="secondary"
            onPress={() => setCreating(true)}
          >
            <UserPlusIcon className="size-3.5" />
            Add bot
          </Button>
          <Tooltip.Content>{ADMIN_ONLY_TOOLTIP}</Tooltip.Content>
        </Tooltip>
      </div>

      {admin ? (
        // Remounted per host, so a dialog opened against one host cannot reopen against another
        <HostBoard
          bots={data.bots}
          host={host}
          jobId={followed[host.ip] ?? null}
          key={host.ip}
          onJob={(jobId) => follow(host.ip, jobId)}
        />
      ) : (
        <Panel meta="admin only" title={`Emulators on ${host.label}`}>
          <p className="p-pane text-[11.5px] text-muted">
            {ADMIN_ONLY_TOOLTIP}. Reading a host's emulators runs a command on
            it over SSH, so it is gated exactly like changing one.
          </p>
        </Panel>
      )}

      {creating && (
        <CreateBotDialog
          hosts={data.hosts}
          initialIp={host.ip}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  );
}
