"use client";

import { Button, cn, Popover, RangeCalendar } from "@heroui/react";
import { CalendarDate } from "@internationalized/date";
import { CalendarBlankIcon, XIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { DayWindow } from "./usePriceMetrics";

// Local-midnight ms ↔ CalendarDate. The window stores plain ms (timezone-free
// day bounds); the calendar speaks CalendarDate, so convert at the boundary.
function toCalendarDate(ms: number): CalendarDate {
  const d = new Date(ms);
  return new CalendarDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

// Any DateValue works — calendar/zoned variants all expose year/month/day.
function toDayMs(date: { year: number; month: number; day: number }): number {
  return new Date(date.year, date.month - 1, date.day).getTime();
}

// "Apr 3 – May 1", dropping the year unless the span crosses one.
function formatRangeLabel(window: DayWindow): string {
  const start = new Date(window.startMs);
  const end = new Date(window.endMs);
  const sameYear = start.getFullYear() === end.getFullYear();
  const opts: Intl.DateTimeFormatOptions = sameYear
    ? { month: "short", day: "numeric" }
    : { month: "short", day: "numeric", year: "2-digit" };
  return `${start.toLocaleDateString(undefined, opts)} – ${end.toLocaleDateString(undefined, opts)}`;
}

type Props = {
  value: DayWindow | null;
  onChange: (window: DayWindow | null) => void;
  /** Earliest selectable day — the first day the series carries data. */
  minDate: Date;
  /** Latest selectable day — today. */
  maxDate: Date;
  label: string;
  chooseLabel: string;
  clearLabel: string;
};

export default function ChartRangeCalendar({
  value,
  onChange,
  minDate,
  maxDate,
  label,
  chooseLabel,
  clearLabel,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const active = value !== null;

  const triggerClass = cn(
    "h-8 gap-1.5 rounded-md px-2.5 text-xs font-semibold tabular-nums transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
    active
      ? "bg-accent-soft text-foreground hover:bg-accent-soft/80"
      : "bg-surface/60 text-muted ring-1 ring-inset ring-border/80 hover:text-foreground",
    // When active a Clear button sits flush to the right, so square that edge.
    active && "rounded-e-none",
  );

  return (
    <div className="inline-flex items-center">
      <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
        <Button aria-label={label} className={triggerClass}>
          <CalendarBlankIcon size={14} weight={active ? "fill" : "regular"} />
          {active && <span>{formatRangeLabel(value)}</span>}
        </Button>
        <Popover.Content
          placement="bottom end"
          className="rounded-lg border border-border bg-overlay p-2.5"
        >
          <Popover.Dialog aria-label={label} className="outline-none">
            <RangeCalendar
              aria-label={chooseLabel}
              firstDayOfWeek="mon"
              minValue={toCalendarDate(minDate.getTime())}
              maxValue={toCalendarDate(maxDate.getTime())}
              defaultFocusedValue={toCalendarDate(maxDate.getTime())}
              value={
                value
                  ? {
                      start: toCalendarDate(value.startMs),
                      end: toCalendarDate(value.endMs),
                    }
                  : null
              }
              onChange={(range) => {
                if (!range) return;
                onChange({
                  startMs: toDayMs(range.start),
                  endMs: toDayMs(range.end),
                });
                setIsOpen(false);
              }}
            >
              <RangeCalendar.Header>
                <RangeCalendar.NavButton slot="previous" />
                {/* Tapping the month/year label opens an integrated year grid,
                    so jumping back across the all-time series is one click. */}
                <RangeCalendar.YearPickerTrigger>
                  <RangeCalendar.YearPickerTriggerHeading />
                  <RangeCalendar.YearPickerTriggerIndicator />
                </RangeCalendar.YearPickerTrigger>
                <RangeCalendar.NavButton slot="next" />
              </RangeCalendar.Header>
              <RangeCalendar.Grid>
                <RangeCalendar.GridHeader>
                  {(day) => (
                    <RangeCalendar.HeaderCell>{day}</RangeCalendar.HeaderCell>
                  )}
                </RangeCalendar.GridHeader>
                <RangeCalendar.GridBody>
                  {(date) => <RangeCalendar.Cell date={date} />}
                </RangeCalendar.GridBody>
              </RangeCalendar.Grid>
              <RangeCalendar.YearPickerGrid>
                <RangeCalendar.YearPickerGridBody>
                  {({ year }) => <RangeCalendar.YearPickerCell year={year} />}
                </RangeCalendar.YearPickerGridBody>
              </RangeCalendar.YearPickerGrid>
            </RangeCalendar>
          </Popover.Dialog>
        </Popover.Content>
      </Popover>

      {active && (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={() => onChange(null)}
          className={cn(
            "flex h-8 items-center rounded-e-md bg-accent-soft px-1.5 text-foreground transition-colors",
            "border-s border-foreground/10 hover:bg-accent-soft/80",
            "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
          )}
        >
          <XIcon size={13} weight="bold" />
        </button>
      )}
    </div>
  );
}
