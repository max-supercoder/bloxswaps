"use client";

import { FIELD_INPUT_CLASS, FIELD_LABEL_CLASS } from "@cms/constants/admin";
import { cn, ListBox, Select } from "@heroui/react";
import type { ReactNode } from "react";

/// Shared form controls, ported from the admin panel this replaces so the field chrome is defined
/// once rather than drifting between screens.

export function Field({
  children,
  label,
  trailing,
}: {
  children: ReactNode;
  label: string;
  trailing?: ReactNode;
}) {
  // A div rather than a label: the control arrives as `children`, so the association is invisible
  // to the linter and would need an id both sides agree on. Controls carry their own placeholder.
  return (
    <div>
      <span
        className={cn(FIELD_LABEL_CLASS, "flex items-center justify-between")}
      >
        {label}
        {trailing}
      </span>
      {children}
    </div>
  );
}

export function TextInput({
  onChange,
  placeholder,
  value,
}: {
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  return (
    <input
      className={FIELD_INPUT_CLASS}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      value={value}
    />
  );
}

export function TextArea({
  onChange,
  placeholder,
  rows = 3,
  value,
}: {
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  value: string;
}) {
  return (
    <textarea
      className={cn(FIELD_INPUT_CLASS, "resize-y")}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      rows={rows}
      value={value}
    />
  );
}

/// Length against an SEO cap, turning red once the field would be truncated in results.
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
        "font-bold text-[11px] tabular-nums",
        length > max ? "text-danger" : "text-foreground/40",
      )}
    >
      {length} / {max}
    </span>
  );
}

export interface SelectOption {
  id: string;
  label: string;
}

/**
 * A native `<select>` draws its menu with the OS palette, which on a dark screen means a white
 * list in another typeface. This renders the options itself, and keeps the trigger on the shared
 * field surface so it lines up with whatever input sits beside it.
 */
export function SelectField({
  className,
  hint,
  label,
  onChange,
  options,
  value,
  wrapperClassName,
}: {
  className?: string;
  /// Shown above the options. For a control whose scope is not obvious from the options alone.
  hint?: string;
  label: string;
  onChange: (value: SelectOption["id"]) => void;
  options: SelectOption[];
  value: SelectOption["id"];
  /// Sizes the control itself. `className` reaches the trigger, which sits inside the control and
  /// so cannot size the flex or grid item the whole select occupies.
  wrapperClassName?: string;
}) {
  return (
    <Select
      aria-label={label}
      className={wrapperClassName}
      onSelectionChange={(key) => onChange(String(key))}
      selectedKey={value}
    >
      <Select.Trigger
        className={cn(
          FIELD_INPUT_CLASS,
          "flex items-center justify-between gap-2 text-left",
          className,
        )}
      >
        <Select.Value className="truncate" />
        <Select.Indicator className="size-3.5 shrink-0 text-foreground/40" />
      </Select.Trigger>

      <Select.Popover className="min-w-(--trigger-width) border border-border/60 bg-overlay p-1">
        {hint && (
          <p className="border-border/40 border-b px-2.5 pt-1 pb-2 text-[11px] text-foreground/40">
            {hint}
          </p>
        )}
        <ListBox className="max-h-72 overflow-y-auto outline-hidden">
          {options.map((option) => (
            <ListBox.Item
              className="cursor-pointer rounded-md px-2.5 py-1.5 text-xs outline-hidden data-focused:bg-surface data-selected:font-bold data-selected:text-accent"
              id={option.id}
              key={option.id}
              textValue={option.label}
            >
              {option.label}
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
