"use client";

import {
  DataTable,
  DataTableHeader,
  DataTableRow,
} from "@botops/src/components/ui/data-table";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { FilterChip } from "@botops/src/components/ui/filter-chip";
import {
  EVENT_OVERSCAN_ROWS,
  EVENT_ROW_HEIGHT_PX,
  EVENT_SEARCH_DEBOUNCE_MS,
  EVENT_SEVERITY_LABEL,
  EVENT_SEVERITY_MARKER,
  EVENT_SEVERITY_TEXT_CLASS,
  EVENT_TABLE_COLUMNS,
} from "@botops/src/constants/events";
import { EVENTS_STREAM_KEY } from "@botops/src/constants/read-model";
import { useEvents } from "@botops/src/hooks/events/useEventsQuery";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { formatDuration, secondsSince } from "@botops/src/lib/format";
import { useFeedStore } from "@botops/src/stores/feed";
import { usePreferencesStore } from "@botops/src/stores/preferences";
import type { BotState } from "@botops/src/types/bot-state";
import type { EventSeverity, FleetEvent } from "@botops/src/types/fleet-event";
import { cn, Input, TextField } from "@heroui/react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef, useState } from "react";

type SeverityFilter = EventSeverity | "all";

const SEVERITY_CHIPS: { key: SeverityFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "error", label: "Errors" },
  { key: "warn", label: "Warnings" },
  { key: "info", label: "Info" },
  { key: "debug", label: "Debug" },
];

// The fleet emits continuously, so the term the buffer is filtered on settles before it is used —
// filtering thousands of rows on every keystroke is what makes a live table feel broken.
const useSettledQuery = (value: string, delayMs: number) => {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return settled;
};

interface EventRowProps {
  event: FleetEvent;
  // null for a fleet-wide event, and for a bot that has left the fleet snapshot
  botName: BotState["name"] | null;
  // Epoch ms of the newest state we trust — every age on the console is measured against it
  now: number;
}

function EventRow({ event, botName, now }: EventRowProps) {
  return (
    <DataTableRow columns={EVENT_TABLE_COLUMNS}>
      <span className="font-mono text-[11px] text-muted tabular-nums">
        {formatDuration(secondsSince(event.occurredAt, now))}
      </span>

      <span
        className={cn(
          "flex min-w-0 items-center gap-1.5 font-mono text-[11px]",
          EVENT_SEVERITY_TEXT_CLASS[event.severity],
        )}
      >
        <span aria-hidden data-st={EVENT_SEVERITY_MARKER[event.severity]} />
        <span className="sr-only">{EVENT_SEVERITY_LABEL[event.severity]}</span>
        <span className="truncate">{event.type}</span>
      </span>

      <span className="truncate text-muted">{botName ?? "Fleet-wide"}</span>

      <span className="flex min-w-0 items-center gap-2">
        {/* Messages run past the column on a narrow window, so the whole line stays readable */}
        <span className="truncate" title={event.message}>
          {event.message}
        </span>
        {/* The one field worth reading on a cancellation, so it ships as its own tag rather than
            only as prose inside the message */}
        {event.cancelReason && (
          <span className="flex-none rounded-full bg-surface px-1.5 py-px font-mono text-[10px] text-warning">
            {event.cancelReason}
          </span>
        )}
      </span>
    </DataTableRow>
  );
}

export function EventStream() {
  const { data, error } = useEvents(null);
  const { data: fleet } = useFleet();
  const now = useFeedStore((state) => state.lastGoodAt);
  const density = usePreferencesStore((state) => state.density);

  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const search = useSettledQuery(query, EVENT_SEARCH_DEBOUNCE_MS)
    .trim()
    .toLowerCase();

  const scrollRef = useRef<HTMLDivElement>(null);
  const events = data?.events;
  const bots = fleet?.bots;

  const botNames = useMemo(
    () =>
      new Map<BotState["botId"], BotState["name"]>(
        (bots ?? []).map((bot) => [bot.botId, bot.name]),
      ),
    [bots],
  );

  // The feed clock re-renders this screen every second, so the one expensive thing it does runs on
  // a change of filter or buffer instead — never on a change of clock.
  const rows = useMemo(
    () =>
      (events ?? []).filter((event) => {
        if (severity !== "all" && event.severity !== severity) return false;
        if (!search) return true;

        const botName = event.botId === null ? "" : botNames.get(event.botId);
        return `${event.type} ${event.message} ${botName ?? ""} ${event.cancelReason ?? ""}`
          .toLowerCase()
          .includes(search);
      }),
    [events, severity, search, botNames],
  );

  const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: rows.length,
    estimateSize: () => EVENT_ROW_HEIGHT_PX[density],
    getScrollElement: () => scrollRef.current,
    overscan: EVENT_OVERSCAN_ROWS,
  });

  // Rows are measured from the DOM as well as estimated, so a density switch has to reach the rows
  // the virtualiser already sized under the old --rh.
  // biome-ignore lint/correctness/useExhaustiveDependencies: trigger-only — density is not read here
  useEffect(() => {
    virtualizer.measure();
  }, [density, virtualizer]);

  // A failed poll leaves the last good buffer in the cache — keep showing it rather than blanking
  if (error && !events) {
    return (
      <EmptyState message="We could not read the event stream. The console keeps retrying in the background." />
    );
  }

  if (!events) return <EmptyState message="Reading the event stream…" />;

  // An empty buffer is not an empty fleet: nothing on the platform writes this stream, so the
  // filters below would only ever narrow nothing down to nothing.
  if (events.length === 0) {
    return (
      <EmptyState
        message={`Nothing writes ${EVENTS_STREAM_KEY} yet, so there is nothing to read here. Fleet events go to Discord webhooks today.`}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex h-[30px] min-w-[280px] items-center gap-[7px] rounded-[8px] border border-border bg-surface px-2.5">
          <MagnifyingGlassIcon className="flex-none text-muted" size={14} />
          <TextField
            aria-label="Search events"
            className="min-w-0 flex-1"
            onChange={setQuery}
            type="search"
            value={query}
          >
            <Input
              className="border-0 bg-transparent px-0 py-0 text-[12px] shadow-none"
              placeholder="Search message, bot, cancel reason"
            />
          </TextField>
        </div>

        {SEVERITY_CHIPS.map((chip) => (
          <FilterChip
            active={severity === chip.key}
            count={
              chip.key === "all"
                ? events.length
                : events.filter((event) => event.severity === chip.key).length
            }
            key={chip.key}
            label={chip.label}
            onSelect={() => setSeverity(chip.key)}
          />
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState message="No events match this filter." />
      ) : (
        <DataTable ariaLabel="Event stream">
          <DataTableHeader columns={EVENT_TABLE_COLUMNS}>
            <span>Age</span>
            <span>Type</span>
            <span>Bot</span>
            <span>Message</span>
          </DataTableHeader>

          {/* The virtualiser owns this element: it reads the scroll offset off it, and the rows
              inside are positioned rather than laid out. */}
          <div className="max-h-[560px] overflow-y-auto" ref={scrollRef}>
            <div
              className="relative w-full"
              style={{ height: virtualizer.getTotalSize() }}
            >
              {virtualizer.getVirtualItems().map((virtualRow) => {
                // The virtualiser counts these same rows, so the miss is the index signature
                // being honest rather than a case that happens
                const event = rows[virtualRow.index];
                if (!event) return null;

                return (
                  <div
                    className="absolute top-0 left-0 w-full"
                    data-index={virtualRow.index}
                    key={event.id}
                    ref={virtualizer.measureElement}
                    style={{ transform: `translateY(${virtualRow.start}px)` }}
                  >
                    <EventRow
                      botName={
                        event.botId === null
                          ? null
                          : (botNames.get(event.botId) ?? null)
                      }
                      event={event}
                      now={now}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2.5 border-t border-separator px-3 py-2 text-[10.5px] text-muted">
            <span className="flex-none font-semibold text-foreground tabular-nums">
              {rows.length} matching
            </span>
            <span>
              Virtualised over the newest page of the {EVENTS_STREAM_KEY} Redis
              stream — the console reads nothing else.
            </span>
          </div>
        </DataTable>
      )}
    </div>
  );
}
