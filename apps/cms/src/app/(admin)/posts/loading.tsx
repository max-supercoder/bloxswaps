import { PANEL_CLASS } from "@cms/constants/admin";
import { ADMIN_PAGE_SIZE } from "@cms/constants/content";
import { Card, Skeleton } from "@heroui/react";

/// The list is a server render behind a database query, and every filter change is a navigation.
/// Holding the old rows on screen with no signal reads as a dead click.
const ROWS = Array.from({ length: Math.min(ADMIN_PAGE_SIZE, 8) }, (_, index) =>
  index.toString(),
);

export default function PostsLoading() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-24 rounded-md" />
          <Skeleton className="h-3 w-96 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-10 w-32 rounded-md" />
      </div>

      <Skeleton className="h-4 w-72 max-w-full rounded-md" />

      <div className={`${PANEL_CLASS} flex flex-wrap gap-2.5 p-3`}>
        <Skeleton className="h-9 min-w-60 flex-1 rounded-md" />
        <Skeleton className="h-9 w-36 rounded-md" />
        <Skeleton className="h-9 w-36 rounded-md" />
        <Skeleton className="h-9 w-28 rounded-md" />
        <Skeleton className="h-9 w-32 rounded-md" />
      </div>

      <Card className="overflow-hidden border border-border/30 bg-overlay">
        {ROWS.map((row) => (
          <div
            className="flex items-center gap-3 border-border/20 border-b px-4 py-4 last:border-b-0"
            key={row}
          >
            <Skeleton className="h-3.5 flex-[2.4] rounded-md" />
            <Skeleton className="h-3.5 flex-1 rounded-md" />
            <Skeleton className="h-3.5 flex-[0.9] rounded-md" />
            <Skeleton className="h-3.5 flex-[0.85] rounded-md" />
            <Skeleton className="h-5 flex-[0.9] rounded-full" />
            <Skeleton className="h-3.5 flex-[0.75] rounded-md" />
          </div>
        ))}
      </Card>
    </div>
  );
}
