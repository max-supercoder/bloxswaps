"use client";

import type { Bot } from "@bloxswaps/database";
import { HostBoard } from "@botops/src/components/emulators/host-board";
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
import type { ProvisionJob } from "@botops/src/types/emulator";
import { useState } from "react";

export function EmulatorsScreen() {
  // The roster is the only thing that knows a host exists — there is no host table
  const { data, error } = useFleet();
  const { data: operator } = useOperator();
  const [selectedIp, setSelectedIp] = useState<Bot["ip"] | null>(null);
  // A provision runs for minutes, so the job being followed is held per host, not per mount
  const [jobIds, setJobIds] = useState<
    Record<Bot["ip"], ProvisionJob["jobId"] | null>
  >({});

  if (error && !data) return <EmptyState message={FLEET_ERROR_MESSAGE} />;
  if (!data) return <EmptyState message={FLEET_LOADING_MESSAGE} />;

  const [firstHost] = data.hosts;
  if (!firstHost) {
    return (
      <EmptyState message="No bot is on the roster, so there is no emulator host to read." />
    );
  }

  const host =
    data.hosts.find((candidate) => candidate.ip === selectedIp) ?? firstHost;

  return (
    <div className="flex flex-col gap-3">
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
      </div>

      {isAdmin(operator?.role ?? "none") ? (
        // Remounted per host, so a dialog opened against one host cannot reopen against another
        <HostBoard
          bots={data.bots}
          host={host}
          jobId={jobIds[host.ip] ?? null}
          key={host.ip}
          onJob={(jobId) =>
            setJobIds((current) => ({ ...current, [host.ip]: jobId }))
          }
        />
      ) : (
        <Panel meta="admin only" title={`Emulators on ${host.label}`}>
          <p className="p-pane text-[11.5px] text-muted">
            {ADMIN_ONLY_TOOLTIP}. Reading a host's emulators runs a command on
            it over SSH, so it is gated exactly like changing one.
          </p>
        </Panel>
      )}
    </div>
  );
}
