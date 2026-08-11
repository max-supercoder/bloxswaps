"use client";

import { Calendar, cn, DateField, DatePicker } from "@heroui/react";
import {
  type DateValue,
  getLocalTimeZone,
  now,
  parseAbsoluteToLocal,
  type ZonedDateTime,
} from "@internationalized/date";

// Shared form controls for the admin content section — giveaways, the blog editor, pages,
// authors and categories all use them, so the field chrome is defined once rather than drifting
// between them.

// Serves inputs, textareas and select triggers alike; the placeholder colour is simply inert on
// the ones that have no placeholder.
export const FIELD_INPUT_CLASS =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-white placeholder:text-gray-500/70 outline-none transition-colors focus:border-accent/70";

export const FIELD_LABEL_CLASS =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-white/50";

export const FIELD_POPOVER_CLASS =
  "rounded-md border border-border/50 bg-overlay text-white";

/** Length against an SEO cap, turning red once the field would be truncated in results. */
export function CharacterCount({
  length,
  max,
}: {
  length: number;
  max: number;
}) {
  return (
    <span
      className={cn(
        "text-[11px] font-bold tabular-nums",
        length > max ? "text-danger" : "text-white/40",
      )}
    >
      {length} / {max}
    </span>
  );
}

// Bridge a DTO's `Date` to/from the DatePicker's @internationalized/date value
export const toDateValue = (value: string | Date): ZonedDateTime =>
  parseAbsoluteToLocal(new Date(value).toISOString());

export const fromDateValue = (value: DateValue): Date =>
  "timeZone" in value ? value.toDate() : value.toDate(getLocalTimeZone());

export function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is passed in as children
    <label className="block space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-bold text-white">
        {icon}
        {label}
      </span>
      {children}
    </label>
  );
}

export function DateTimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Date | null;
  onChange: (value: Date | null) => void;
}) {
  return (
    <Field label={label}>
      <DatePicker
        aria-label={label}
        granularity="minute"
        hourCycle={12}
        placeholderValue={now(getLocalTimeZone())}
        value={value ? toDateValue(value) : null}
        onChange={(next) => onChange(next ? fromDateValue(next) : null)}
      >
        <DateField.Group
          className={cn(FIELD_INPUT_CLASS, "flex items-center gap-1")}
        >
          <DateField.Input className="flex flex-1">
            {(segment) => <DateField.Segment segment={segment} />}
          </DateField.Input>
          <DateField.Suffix>
            <DatePicker.Trigger className="text-gray-400 transition-colors hover:text-white">
              <DatePicker.TriggerIndicator />
            </DatePicker.Trigger>
          </DateField.Suffix>
        </DateField.Group>
        <DatePicker.Popover className="rounded-md border border-border/50 bg-overlay p-3 text-white">
          <Calendar aria-label={label}>
            <Calendar.Header>
              <Calendar.YearPickerTrigger>
                <Calendar.YearPickerTriggerHeading />
                <Calendar.YearPickerTriggerIndicator />
              </Calendar.YearPickerTrigger>
              <Calendar.NavButton slot="previous" />
              <Calendar.NavButton slot="next" />
            </Calendar.Header>
            <Calendar.Grid>
              <Calendar.GridHeader>
                {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
              </Calendar.GridHeader>
              <Calendar.GridBody>
                {(date) => <Calendar.Cell date={date} />}
              </Calendar.GridBody>
            </Calendar.Grid>
          </Calendar>
        </DatePicker.Popover>
      </DatePicker>
    </Field>
  );
}
