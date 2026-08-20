import { NOT_REPORTED } from "@botops/src/constants/read-model";
import type { EmulatorFingerprint } from "@botops/src/types/emulator";
import { cn } from "@heroui/react";
import { Fragment } from "react";

// MuMu randomises these four per clone, and the whole fleet on a host must wear the Template's
const FIELDS = [
  "brand",
  "model",
  "miit",
  "imei",
] as const satisfies readonly (keyof EmulatorFingerprint)[];

const FIELD_LABELS: Record<(typeof FIELDS)[number], string> = {
  brand: "Brand",
  model: "Model",
  miit: "MIIT",
  imei: "IMEI",
};

// A value MuMu never held is null on both sides, and two blanks are not a match — they are two blanks
const matches = (
  expected: EmulatorFingerprint[keyof EmulatorFingerprint],
  actual: Partial<EmulatorFingerprint>[keyof EmulatorFingerprint],
) => expected !== null && expected === actual;

interface FingerprintLineProps {
  fingerprint: EmulatorFingerprint;
  // The Template's own fingerprint. Given, every field that differs from it is inked as wrong.
  expected?: EmulatorFingerprint;
  className?: string;
}

export function FingerprintLine({
  fingerprint,
  expected,
  className,
}: FingerprintLineProps) {
  return (
    <span
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-1.5 font-mono text-[10.5px]",
        className,
      )}
    >
      {FIELDS.map((field, position) => (
        <Fragment key={field}>
          {position > 0 && (
            <span aria-hidden className="text-muted/50">
              ·
            </span>
          )}
          <span
            className={cn(
              "truncate",
              expected && !matches(expected[field], fingerprint[field])
                ? "font-bold text-danger"
                : "text-muted",
            )}
            title={FIELD_LABELS[field]}
          >
            {fingerprint[field] ?? NOT_REPORTED}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

// Field by field, both sides — a mismatch is only actionable once you can see which value drifted
export function FingerprintDiff({
  actual,
  expected,
  // A runtime reading covers only the two fields Android exposes, so the diff is told what it may
  // compare rather than inking the other two as drifted when they were never readable
  fields = FIELDS,
}: {
  actual: Partial<EmulatorFingerprint>;
  expected: EmulatorFingerprint;
  fields?: readonly (keyof EmulatorFingerprint)[];
}) {
  return (
    <div className="grid grid-cols-[52px_minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-1 text-[10.5px]">
      <span className="font-semibold text-muted uppercase tracking-[0.06em]">
        Field
      </span>
      <span className="font-semibold text-muted uppercase tracking-[0.06em]">
        Template
      </span>
      <span className="font-semibold text-muted uppercase tracking-[0.06em]">
        This emulator
      </span>

      {fields.map((field) => (
        <Fragment key={field}>
          <span className="text-muted">{FIELD_LABELS[field]}</span>
          <span className="truncate font-mono text-muted">
            {expected[field] ?? NOT_REPORTED}
          </span>
          <span
            className={cn(
              "truncate font-mono",
              matches(expected[field], actual[field])
                ? "text-muted"
                : "font-bold text-danger",
            )}
          >
            {actual[field] ?? NOT_REPORTED}
          </span>
        </Fragment>
      ))}
    </div>
  );
}
