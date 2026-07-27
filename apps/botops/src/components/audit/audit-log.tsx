"use client";

import {
  DataTable,
  DataTableBody,
  DataTableHeader,
  DataTableRow,
} from "@botops/src/components/ui/data-table";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { useAudit } from "@botops/src/hooks/audit/useAuditQuery";
import type { AuditEntry } from "@botops/src/types/audit-entry";
import { cn } from "@heroui/react";
import { FlaskIcon } from "@phosphor-icons/react";

const COLUMNS = "74px 120px 170px 150px 1fr";

function AuditRow({ entry }: { entry: AuditEntry }) {
  const failed = entry.result === "failed";

  return (
    <DataTableRow columns={COLUMNS}>
      <span className="font-mono text-[11px] text-muted tabular-nums">
        {new Date(entry.when).toLocaleTimeString("en-GB")}
      </span>

      {/* 120px of column, so the cell shows the local part and the title carries the full identity */}
      <span className="truncate font-semibold" title={entry.actorEmail}>
        {entry.actorEmail.replace(/@.*/, "")}
      </span>

      <span className="truncate font-mono text-[11px] text-info">
        {entry.action}
      </span>

      <span className="truncate text-muted">{entry.target}</span>

      <span
        className={cn(
          "flex min-w-0 items-center gap-1.5",
          failed ? "text-danger" : "text-muted",
        )}
      >
        {/* A command result, not a bot status: the shapes are reused, the name is the wire value */}
        <span aria-hidden data-st={failed ? "down" : "live"} />
        <span className="sr-only">{entry.result}</span>
        {/* The one place "failed" belongs — it is the gateway's own verbatim result */}
        <span className="truncate">
          {failed ? `failed — ${entry.detail}` : entry.detail}
        </span>
      </span>
    </DataTableRow>
  );
}

export function AuditLog() {
  // Paging backwards is not designed yet, so this reads the newest page and stops
  const { data, isPending } = useAudit(null);

  if (isPending) return <EmptyState message="Loading the audit log…" />;

  // GET /api/audit answers 501 until apps/api persists commands, so this is the state an operator
  // actually sees. Saying "we could not load it" would read as a transient failure worth retrying.
  if (!data) {
    return (
      <div className="flex gap-2.5 rounded-md border border-[color-mix(in_oklab,var(--warning)_45%,var(--border))] border-dashed bg-[color-mix(in_oklab,var(--warning)_7%,var(--overlay))] px-[13px] py-[11px]">
        <FlaskIcon className="mt-px flex-none text-warning" size={16} />
        <div>
          <div className="font-bold text-[12px]">
            Not wired up yet — this is the design
          </div>
          <p className="mt-1 max-w-[82ch] text-pretty text-[11.5px] text-muted leading-[1.55]">
            No table records operator commands and the API exposes no audit
            endpoint, so there is nothing to read back. Every command the
            console sends is logged where the console runs, with the operator
            who fired it, until one exists.
          </p>
        </div>
      </div>
    );
  }

  if (data.entries.length === 0)
    return <EmptyState message="No operator action has been recorded yet." />;

  return (
    <DataTable ariaLabel="Audit log">
      <DataTableHeader columns={COLUMNS}>
        <span>When</span>
        <span>Who</span>
        <span>Action</span>
        <span>Target</span>
        <span>Result</span>
      </DataTableHeader>
      <DataTableBody>
        {data.entries.map((entry) => (
          <AuditRow
            entry={entry}
            key={`${entry.when}-${entry.action}-${entry.target}`}
          />
        ))}
      </DataTableBody>
    </DataTable>
  );
}
