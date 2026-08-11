"use client";

import { MEDIA_ACCEPT_ATTRIBUTE } from "@bloxswaps/common";
import { Calendar, cn, DateField, DatePicker } from "@heroui/react";
import {
  type DateValue,
  getLocalTimeZone,
  now,
  parseAbsoluteToLocal,
  type ZonedDateTime,
} from "@internationalized/date";
import {
  SpinnerIcon,
  TrashIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { useUploadImage } from "@web/src/hooks/admin/useContentQueries";
import { useRef } from "react";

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

/**
 * Uploads a file to S3 and writes the resulting URL back, with the URL itself left editable so an
 * image already hosted elsewhere can still be pasted in. Used for author avatars and a post's
 * featured image; the editor has its own copy inside the image popover because it inserts a node
 * rather than filling a field.
 */
export function ImageUploadField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadImage();

  return (
    <div>
      <span className={FIELD_LABEL_CLASS}>{label}</span>

      <div className="flex items-center gap-2.5">
        {value ? (
          // A plain img: next/image would need every past and future CDN host in remotePatterns,
          // and this is a 56px admin preview, not a page asset.
          // biome-ignore lint/performance/noImgElement: see above
          <img
            alt=""
            className="size-14 shrink-0 rounded-md border border-border/50 object-cover"
            src={value}
          />
        ) : (
          <div className="flex size-14 shrink-0 items-center justify-center rounded-md border border-dashed border-border/50 text-[10px] text-white/30">
            None
          </div>
        )}

        <div className="flex-1 space-y-1.5">
          <input
            aria-label={`${label} URL`}
            className={FIELD_INPUT_CLASS}
            placeholder="https://…"
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              accept={MEDIA_ACCEPT_ATTRIBUTE}
              className="hidden"
              type="file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Reset first, or picking the same file twice fires no change event.
                event.target.value = "";
                if (file)
                  upload.mutate(file, {
                    onSuccess: (result) => onChange(result.url),
                  });
              }}
            />
            <button
              className="flex items-center gap-1.5 rounded-md border border-border/50 px-2.5 py-1.5 text-[11px] font-bold text-white/70 transition-colors hover:border-accent/50 hover:text-white disabled:opacity-50"
              disabled={upload.isPending}
              type="button"
              onClick={() => inputRef.current?.click()}
            >
              {upload.isPending ? (
                <SpinnerIcon className="animate-spin" size={13} />
              ) : (
                <UploadSimpleIcon size={13} weight="bold" />
              )}
              {upload.isPending ? "Uploading…" : "Upload"}
            </button>
            {value && (
              <button
                className="flex items-center gap-1.5 rounded-md border border-border/50 px-2.5 py-1.5 text-[11px] font-bold text-white/50 transition-colors hover:border-danger/50 hover:text-danger"
                type="button"
                onClick={() => onChange("")}
              >
                <TrashIcon size={13} />
                Remove
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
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
