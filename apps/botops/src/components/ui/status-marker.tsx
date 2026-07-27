import { STATUS_LABELS, STATUS_TEXT_CLASS } from "@botops/src/constants/status";
import type { BotStatus } from "@botops/src/types/bot-status";
import { cn } from "@heroui/react";

// "No data" is a column label. Read out on its own next to a bot's name it says nothing about what
// is missing, and a reader has no shape and no colour to fall back on — so `unknown` is the one
// status whose spoken name is longer than its written one. The other seven already read as claims.
const UNKNOWN_SPOKEN_NAME =
  "No data — nothing on the platform reports this bot's state";

// The shape lives in globals.css under [data-st]; [data-mode] on the shell decides whether the
// glyph or the label shows, so both always render and the screen-reader copy sits outside both.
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
