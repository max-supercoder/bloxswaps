import type { ContentStatus } from "@bloxswaps/database";
import { cn } from "@heroui/react";
import { CONTENT_STATUS_LABELS, CONTENT_STATUS_STYLES } from "./constants";

export default function StatusBadge({ status }: { status: ContentStatus }) {
  return (
    <span
      className={cn(
        "inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide",
        CONTENT_STATUS_STYLES[status],
      )}
    >
      {CONTENT_STATUS_LABELS[status]}
    </span>
  );
}
