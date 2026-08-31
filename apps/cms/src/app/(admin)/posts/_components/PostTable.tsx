"use client";

import { createDraftAction } from "@cms/app/(admin)/posts/actions";
import {
  CONTENT_STATUS_LABELS,
  CONTENT_STATUS_STYLES,
  OVERDUE_LABEL,
  OVERDUE_STYLE,
  PRIMARY_ACTION_CLASS,
} from "@cms/constants/admin";
import type { Category, Post, PostTranslation } from "@cms/generated/client";
import { Card, cn } from "@heroui/react";
import { CaretRightIcon, StarIcon } from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";

/// Rows are shaped on the server: the client renders strings and counts, never Prisma models or
/// Date objects, so nothing crosses the boundary that the list does not draw.
export interface PostRow {
  id: Post["id"];
  title: PostTranslation["title"];
  slug: PostTranslation["slug"];
  /// The lead byline only. A post with more authors carries the rest as a count.
  author: string;
  coAuthorCount: number;
  category: Category["name"];
  isFeatured: Post["isFeatured"];
  approvedLocales: number;
  totalLocales: number;
  needsReview: boolean;
  status: Post["status"];
  /// Scheduled, and its date has passed. See OVERDUE_LABEL.
  isOverdue: boolean;
  modified: string;
}

// Every column is minmax(0,…): a bare `fr` is really minmax(auto,…), which refuses to shrink past
// its content, so a narrow window made the row overlap itself instead of truncating. The floor then
// keeps the columns readable rather than crushing six of them, and the Card scrolls to reach them.
const GRID =
  "grid min-w-[56rem] grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.85fr)_minmax(0,0.8fr)_auto] items-center gap-3";

export function PostTable({
  isFiltered,
  posts,
}: {
  isFiltered: boolean;
  posts: PostRow[];
}) {
  return (
    <Card className="overflow-x-auto border border-border/30 bg-overlay">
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
        <div>Updated</div>
        <div className="w-4" />
      </div>

      {posts.length === 0 && <EmptyList isFiltered={isFiltered} />}

      {posts.map((post) => (
        <Link
          className={cn(
            GRID,
            "group border-border/20 border-b px-4 py-3 outline-hidden transition-colors last:border-b-0 hover:bg-surface/50 focus-visible:bg-surface/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
          )}
          href={`/posts/${post.id}` as Route}
          key={post.id}
        >
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center gap-1.5">
              <span className="truncate font-bold text-foreground text-sm">
                {post.title}
              </span>
              {post.isFeatured && (
                <StarIcon
                  aria-label="Featured"
                  className="shrink-0 text-warning"
                  size={12}
                  weight="fill"
                />
              )}
            </span>
            {/* An editor recognises a post by its URL as often as by its title, and 21 locales of
                the same article share one. */}
            <span className="truncate font-mono text-[11px] text-foreground/35">
              /{post.slug || "no-slug"}
            </span>
          </div>

          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className="truncate text-foreground/70 text-sm">
              {post.author}
            </span>
            {post.coAuthorCount > 0 && (
              <span className="shrink-0 text-foreground/35 text-xs tabular-nums">
                +{post.coAuthorCount}
              </span>
            )}
          </div>

          <div className="truncate text-foreground/70 text-sm">
            {post.category}
          </div>

          <TranslationCoverage post={post} />

          <div>
            <StatusBadge isOverdue={post.isOverdue} status={post.status} />
          </div>

          <div className="text-foreground/50 text-xs">{post.modified}</div>

          <CaretRightIcon
            className="w-4 shrink-0 text-foreground/25 opacity-0 transition-opacity group-hover:opacity-100"
            size={14}
          />
        </Link>
      ))}
    </Card>
  );
}

/**
 * Two different nothings. An empty library needs the way in; an over-filtered one needs the way
 * back, and telling an editor to "create a post" when they have 37 of them would be wrong.
 */
function EmptyList({ isFiltered }: { isFiltered: boolean }) {
  if (isFiltered)
    return (
      <div className="flex flex-col items-center gap-1 px-4 py-14 text-center">
        <p className="font-semibold text-foreground text-sm">
          No posts match these filters
        </p>
        <p className="max-w-sm text-foreground/50 text-xs">
          Search matches a title or a slug in any locale. Clear a filter above
          to widen the results.
        </p>
      </div>
    );

  return (
    <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
      <div className="flex flex-col items-center gap-1">
        <p className="font-semibold text-foreground text-sm">No posts yet</p>
        <p className="max-w-sm text-foreground/50 text-xs">
          A post is written once in English, then machine-translated into the
          other locales for an editor to approve.
        </p>
      </div>
      <form action={createDraftAction}>
        <button className={PRIMARY_ACTION_CLASS} type="submit">
          Write the first post
        </button>
      </form>
    </div>
  );
}

export function StatusBadge({
  isOverdue,
  status,
}: {
  /// Only meaningful on a scheduled post. Replaces the label rather than sitting beside it: two
  /// badges on one row would read as two states, and the post only has one.
  isOverdue?: boolean;
  status: Post["status"];
}) {
  return (
    <span
      className={cn(
        "inline-block rounded-full border px-2.5 py-0.5 font-bold text-[11px] tracking-wide",
        isOverdue ? OVERDUE_STYLE : CONTENT_STATUS_STYLES[status],
      )}
    >
      {isOverdue ? OVERDUE_LABEL : CONTENT_STATUS_LABELS[status]}
    </span>
  );
}

/**
 * Approved locales out of the total, as a meter and a count. The count alone is two numbers to
 * divide; the meter leads because a column of meters all starting at the same edge is what makes
 * a half-translated post visible without reading any of them.
 */
function TranslationCoverage({ post }: { post: PostRow }) {
  const isComplete = post.approvedLocales === post.totalLocales;

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="h-1 w-9 shrink-0 overflow-hidden rounded-full bg-foreground/15">
        <span
          className={cn(
            "block h-full rounded-full",
            isComplete ? "bg-success" : "bg-foreground/45",
          )}
          style={{
            width: `${Math.round((post.approvedLocales / Math.max(post.totalLocales, 1)) * 100)}%`,
          }}
        />
      </span>

      <span
        className={cn(
          "font-bold text-xs tabular-nums",
          isComplete ? "text-success" : "text-foreground/60",
        )}
      >
        {post.approvedLocales}/{post.totalLocales}
      </span>

      {post.needsReview && (
        <span className="shrink-0">
          <span className="block size-1.5 rounded-full bg-warning" />
          <span className="sr-only">Machine translations awaiting review</span>
        </span>
      )}
    </div>
  );
}
