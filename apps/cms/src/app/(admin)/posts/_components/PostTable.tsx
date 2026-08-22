"use client";

import { Card, cn } from "@heroui/react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import {
  CONTENT_STATUS_LABELS,
  CONTENT_STATUS_STYLES,
} from "../../../../constants/admin";

/// Rows are shaped on the server: the client renders strings and counts, never Prisma models or
/// Date objects, so nothing crosses the boundary that the list does not draw.
export interface PostRow {
  id: string;
  title: string;
  author: string;
  category: string;
  approvedLocales: number;
  totalLocales: number;
  needsReview: boolean;
  status: keyof typeof CONTENT_STATUS_LABELS;
  modified: string;
}

const GRID = "grid grid-cols-[2.4fr_1fr_1fr_0.8fr_0.9fr_0.9fr] gap-3";

export function PostTable({ posts }: { posts: PostRow[] }) {
  const router = useRouter();

  return (
    <Card className="overflow-hidden border border-border/30 bg-overlay">
      <div
        className={cn(
          GRID,
          "border-border/30 border-b px-4 py-3 font-bold text-[11px] text-foreground/50 uppercase tracking-wider",
        )}
      >
        <div>Title</div>
        <div>Author</div>
        <div>Category</div>
        <div>Locales</div>
        <div>Status</div>
        <div>Modified</div>
      </div>

      {posts.length === 0 && (
        <div className="py-10 text-center text-foreground/50 text-sm">
          No posts match the current filters.
        </div>
      )}

      {posts.map((post) => (
        <button
          className={cn(
            GRID,
            "w-full items-center border-border/20 border-b px-4 py-3 text-left transition-colors hover:bg-surface/50",
          )}
          key={post.id}
          onClick={() => router.push(`/posts/${post.id}` as Route)}
          type="button"
        >
          <div className="truncate font-bold text-foreground text-sm">
            {post.title}
          </div>
          <div className="truncate text-foreground/70 text-sm">
            {post.author}
          </div>
          <div className="truncate text-foreground/70 text-sm">
            {post.category}
          </div>
          <TranslationCoverage post={post} />
          <div>
            <StatusBadge status={post.status} />
          </div>
          <div className="text-foreground/50 text-xs">{post.modified}</div>
        </button>
      ))}
    </Card>
  );
}

export function StatusBadge({
  status,
}: {
  status: keyof typeof CONTENT_STATUS_LABELS;
}) {
  return (
    <span
      className={cn(
        "inline-block rounded-full border px-2.5 py-0.5 font-bold text-[11px] tracking-wide",
        CONTENT_STATUS_STYLES[status],
      )}
    >
      {CONTENT_STATUS_LABELS[status]}
    </span>
  );
}

/// Approved locales out of the total that could be translated.
function TranslationCoverage({ post }: { post: PostRow }) {
  return (
    <div className="flex items-center gap-1.5">
      <span
        className={cn(
          "font-bold text-xs tabular-nums",
          post.approvedLocales === post.totalLocales
            ? "text-success"
            : "text-foreground/60",
        )}
      >
        {post.approvedLocales}/{post.totalLocales}
      </span>
      {post.needsReview && (
        <span
          className="h-1.5 w-1.5 rounded-full bg-warning"
          title="Machine translations awaiting review"
        />
      )}
    </div>
  );
}
