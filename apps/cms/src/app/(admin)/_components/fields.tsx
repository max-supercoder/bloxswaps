"use client";

import { cn } from "@heroui/react";
import type { ReactNode } from "react";
import { FIELD_INPUT_CLASS, FIELD_LABEL_CLASS } from "../../../constants/admin";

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
