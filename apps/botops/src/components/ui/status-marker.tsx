import { STATUS_LABELS, STATUS_TEXT_CLASS } from "@botops/src/constants/status";
import type { BotStatus } from "@botops/src/types/bot-status";
import { cn } from "@heroui/react";

// "No data" alone says nothing to a reader with no shape or colour to fall back on
const UNKNOWN_SPOKEN_NAME =
  "No data — nothing on the platform reports this bot's state";

// Shape is CSS on [data-st]; [data-mode] picks glyph or label, so both always render
export function StatusGlyph({ status }: { status: BotStatus }) {
  return (
    <>
      <span aria-hidden data-st={status} />
      <span className="sr-only">
        {status === "unknown" ? UNKNOWN_SPOKEN_NAME : STATUS_LABELS[status]}
      </span>
    </>
  );
}

export function StatusMarker({ status }: { status: BotStatus }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <StatusGlyph status={status} />
      <span
        aria-hidden
        className={cn("truncate font-semibold", STATUS_TEXT_CLASS[status])}
        data-stlabel
      >
        {STATUS_LABELS[status]}
      </span>
    </span>
  );
}
