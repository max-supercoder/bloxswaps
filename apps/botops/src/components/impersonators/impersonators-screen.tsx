"use client";

import {
  DataTable,
  DataTableBody,
  DataTableHeader,
  DataTableRow,
} from "@botops/src/components/ui/data-table";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { Panel } from "@botops/src/components/ui/panel";
import { ROUTES } from "@botops/src/constants/nav";
import { useImpersonatorScan } from "@botops/src/hooks/impersonators/useImpersonatorScan";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import { ADMIN_ONLY_TOOLTIP, isAdmin } from "@botops/src/lib/access";
import { pluralize } from "@botops/src/lib/format";
import type { ImpersonatorSighting } from "@botops/src/types/impersonator";
import { Button, cn, Tooltip } from "@heroui/react";
import { CircleNotchIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import Link from "next/link";

const COLUMNS =
  "minmax(150px,1.2fr) minmax(150px,1.2fr) 110px minmax(120px,0.9fr) minmax(140px,1fr) 96px";

// The tight tier is the one the bot service auto-bans on, so it reads differently from a pattern hit
function Tier({ sighting }: { sighting: ImpersonatorSighting }) {
  return (
    <span
      className={cn(
        "font-semibold text-[10px] uppercase tracking-[0.06em]",
        sighting.isCloseToBotName ? "text-danger" : "text-warning",
      )}
      title={
        sighting.isCloseToBotName
          ? "Close to a real bot name — the bot service bans this tier outright when it sees it"
          : "Matched the wider pattern check, which is alert-only because real users trip it"
      }
    >
      {sighting.isCloseToBotName ? "Close match" : "Pattern"}
    </span>
  );
}

export function ImpersonatorsScreen() {
  const { data: operator } = useOperator();
  const scan = useImpersonatorScan();
  const admin = isAdmin(operator?.role ?? "none");
  const result = scan.data;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Tooltip delay={0}>
          <Button
            className="h-7 px-2.5 text-[11.5px]"
            isDisabled={!admin || scan.isPending}
            onPress={() => scan.mutate()}
            size="sm"
            variant="primary"
          >
            {scan.isPending ? (
              <CircleNotchIcon className="animate-bo-spin" size={13} />
            ) : (
              <MagnifyingGlassIcon size={13} />
            )}
            {scan.isPending ? "Reading every lobby…" : "Scan lobbies"}
          </Button>
          <Tooltip.Content>{ADMIN_ONLY_TOOLTIP}</Tooltip.Content>
        </Tooltip>

        <span className="ms-auto text-[11px] text-muted">
          {result
            ? `${pluralize(result.playersChecked, "player")} across ${pluralize(result.lobbiesRead, "lobby")}, read at ${new Date(result.scannedAt).toLocaleTimeString()}`
            : "Each scan is one live lobby read per bot, so it runs only when you ask"}
        </span>
      </div>

      {result && result.failures.length > 0 && (
        <Panel
          meta={pluralize(result.failures.length, "lobby")}
          title="Not read"
        >
          <div className="flex flex-col gap-1 p-pane">
            <p className="text-[11px] text-muted leading-[1.5]">
              These lobbies did not answer, so nothing in them was checked — an
              empty result below does not clear them.
            </p>
            {result.failures.map((failure) => (
              <p className="text-[11px] text-warning" key={failure.botId}>
                {failure.botName}: {failure.reason}
              </p>
            ))}
          </div>
        </Panel>
      )}

      {!result && !scan.isPending && (
        <EmptyState message="Nothing has been scanned yet. A scan checks every live lobby's players against the same name check the bot service runs on friend requests and joins." />
      )}

      {result && result.sightings.length === 0 && (
        <EmptyState
          message={`No player in ${pluralize(result.lobbiesRead, "lobby")} matched the impersonation check.`}
        />
      )}

      {result && result.sightings.length > 0 && (
        <DataTable ariaLabel="Potential impersonators" minWidthPx={860} stripe>
          <DataTableHeader columns={COLUMNS}>
            <span>Username</span>
            <span>Display name</span>
            <span>Tier</span>
            <span>Signal</span>
            <span>In lobby of</span>
            <span className="justify-self-end">Already</span>
          </DataTableHeader>

          <DataTableBody>
            {result.sightings.map((sighting) => (
              <DataTableRow
                columns={COLUMNS}
                key={`${sighting.botId}:${sighting.userId}`}
              >
                <span className="truncate font-semibold">
                  {sighting.username}
                </span>
                <span className="truncate">{sighting.displayName}</span>
                <Tier sighting={sighting} />
                <span className="truncate font-mono text-[11px] text-muted">
                  {sighting.method}
                </span>
                <span className="flex min-w-0 items-baseline gap-1.5">
                  <Link
                    className="truncate hover:underline"
                    href={ROUTES.bot(sighting.botId)}
                  >
                    {sighting.botName}
                  </Link>
                  <span className="flex-none text-[10px] text-muted">
                    {sighting.host}
                  </span>
                </span>
                <span className="justify-self-end text-[10px]">
                  {sighting.isBlocked ? (
                    <span className="text-success">blocked</span>
                  ) : sighting.hasTrade ? (
                    <span className="text-warning">trading</span>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </span>
              </DataTableRow>
            ))}
          </DataTableBody>
        </DataTable>
      )}
    </div>
  );
}
