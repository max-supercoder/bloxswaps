import { ActivityList } from "@cms/app/(admin)/_components/ActivityList";
import { PANEL_CLASS } from "@cms/constants/admin";
import { ACTIVITY_PAGE_LIMIT } from "@cms/constants/content";
import { listActivity } from "@cms/lib/admin/activity";
import { cn } from "@heroui/react";
import { ArrowLeftIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";

export default async function ActivityPage() {
  const { entries, isTruncated } = await listActivity();

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-bold text-2xl">Activity</h1>
          {/* Said once, here and on the dashboard panel, because a feed that mixes recorded acts
              with last-changed stamps would otherwise read as a full audit trail. */}
          <p className="mt-1 max-w-2xl text-foreground/50 text-xs leading-relaxed">
            Everything that has happened across the CMS. Blog entries are
            recorded as they happen and name who did it; pages, categories and
            authors have no such record, so they show when they last changed and
            repeated edits appear once.
          </p>
        </div>

        <Link
          className="flex shrink-0 items-center gap-1.5 rounded-md border border-border/50 px-2.5 py-1.5 font-bold text-foreground/70 text-xs transition-colors hover:border-accent/40 hover:text-foreground"
          href="/"
        >
          <ArrowLeftIcon size={12} weight="bold" />
          Dashboard
        </Link>
      </div>

      <section className={cn(PANEL_CLASS, "overflow-hidden")}>
        <ActivityList entries={entries} />
      </section>

      {isTruncated && (
        <p className="text-[11px] text-foreground/35">
          Showing the most recent {ACTIVITY_PAGE_LIMIT}. Older entries are not
          listed.
        </p>
      )}
    </div>
  );
}
