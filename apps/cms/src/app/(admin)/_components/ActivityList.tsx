import {
  ACTIVITY_KIND_LABELS,
  type ActivityEntry,
} from "@cms/lib/admin/activity";
import { cn } from "@heroui/react";
import type { Route } from "next";
import Link from "next/link";

/**
 * One entry per line, read as a sentence. Where the CMS records who acted the person is the
 * subject; where it does not, the record is, and the line reads in the passive rather than
 * inventing an actor. The chip names the content area, which is the one thing a mixed feed has to
 * make obvious at a glance.
 */
export function ActivityList({ entries }: { entries: ActivityEntry[] }) {
  if (entries.length === 0)
    return (
      <p className="px-5 py-8 text-center text-foreground/40 text-xs">
        Nothing has happened yet.
      </p>
    );

  return (
    <>
      {entries.map((entry) => (
        <ActivityRow entry={entry} key={entry.id} />
      ))}
    </>
  );
}

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  const sentence = (
    <span className="min-w-0 flex-1 truncate text-foreground/55 text-xs">
      {entry.actor ? (
        <>
          <span className="font-semibold text-foreground">{entry.actor}</span>{" "}
          {entry.verb}{" "}
          <span className="font-semibold text-foreground/90">
            {entry.target}
          </span>
        </>
      ) : (
        <>
          <span className="font-semibold text-foreground/90">
            {entry.target}
          </span>{" "}
          {entry.verb}
        </>
      )}
    </span>
  );

  const body = (
    <>
      <span className="w-16 shrink-0 rounded-md bg-surface-secondary py-0.5 text-center font-semibold text-[10px] text-foreground/60 uppercase tracking-[0.04em]">
        {ACTIVITY_KIND_LABELS[entry.kind]}
      </span>
      {sentence}
      <span
        className="shrink-0 text-[11px] text-foreground/40"
        title={entry.exact}
      >
        {entry.at}
      </span>
    </>
  );

  const className =
    "flex items-center gap-3 border-border/40 border-b px-5 py-3 last:border-b-0";

  // Only post entries have somewhere to go: the other screens are not on this branch yet, and a
  // row that navigates nowhere is worse than one that only reports.
  if (!entry.href) return <div className={className}>{body}</div>;

  return (
    <Link
      className={cn(
        className,
        "transition-colors hover:bg-surface-secondary/50",
      )}
      href={entry.href as Route}
    >
      {body}
    </Link>
  );
}
