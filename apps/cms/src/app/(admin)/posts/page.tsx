import { defaultLocale, locales } from "@bloxswaps/common";
import { PRIMARY_ACTION_CLASS } from "@cms/constants/admin";
import { ADMIN_PAGE_SIZE } from "@cms/constants/content";
import type { Post } from "@cms/generated/client";
import { formatDate } from "@cms/lib/admin/format";
import {
  type AdminPostListItem,
  isOverdue,
  listAuthorOptions,
  listCategoryOptions,
  listLocaleOptions,
  listPosts,
  summarisePosts,
} from "@cms/lib/admin/posts";
import { cn } from "@heroui/react";
import { PlusIcon } from "@phosphor-icons/react/ssr";
import type { Route } from "next";
import Link from "next/link";
import { PostFilters } from "./_components/PostFilters";
import { type PostRow, PostTable } from "./_components/PostTable";
import { createDraftAction } from "./actions";

/**
 * The list shows the source title; a locale filter narrows which posts appear, not which title is
 * displayed. A post with no English row is an import artefact, so fall through to whatever it has.
 *
 * Coverage counts against every locale the site ships, not against the locales that happen to hold
 * a translation today — a post missing from all of them is exactly what the column has to show.
 */
function toRow(post: AdminPostListItem): PostRow {
  const source =
    post.translations.find(
      (translation) => translation.locale === defaultLocale,
    ) ?? post.translations[0];

  return {
    id: post.id,
    title: source?.title ?? "Untitled",
    slug: source?.slug ?? "",
    author: post.authors[0]?.name ?? "No byline",
    coAuthorCount: Math.max(post.authors.length - 1, 0),
    category: post.category.name,
    isFeatured: post.isFeatured,
    approvedLocales: post.translations.filter(
      (translation) => translation.status === "APPROVED",
    ).length,
    totalLocales: locales.length,
    needsReview: post.translations.some(
      (translation) => translation.status === "MACHINE_TRANSLATED",
    ),
    status: post.status,
    isOverdue: isOverdue(post),
    modified: formatDate(post.updatedAt),
  };
}

interface PostsPageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
    authorId?: string;
    categoryId?: string;
    locale?: string;
  }>;
}

export default async function PostsPage({ searchParams }: PostsPageProps) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  const [{ items, meta }, summary, authors, categories, localeOptions] =
    await Promise.all([
      listPosts({
        page,
        pageSize: ADMIN_PAGE_SIZE,
        search: params.search,
        status: params.status as Post["status"] | undefined,
        authorId: params.authorId,
        categoryId: params.categoryId,
        locale: params.locale,
      }),
      summarisePosts(),
      listAuthorOptions(),
      listCategoryOptions(),
      listLocaleOptions(),
    ]);

  const isFiltered = Boolean(
    params.search ||
      params.status ||
      params.authorId ||
      params.categoryId ||
      params.locale,
  );

  const pageHref = (target: number) => {
    const next = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value) as [string, string][],
    );
    next.set("page", String(target));

    return `/posts?${next.toString()}` as Route;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-bold text-2xl">Blog</h1>
          <p className="mt-1 max-w-xl text-foreground/50 text-xs">
            Every article on bloxswaps.com/blog. A post is written once in
            English and translated into the other {locales.length - 1} locales,
            each approved before it is served.
          </p>
        </div>

        {/* A form, not a link: creating the draft *is* the action, and the editor is where a post
            is written. Asking for a headline first only delayed getting there. */}
        <form action={createDraftAction}>
          <button className={PRIMARY_ACTION_CLASS} type="submit">
            <PlusIcon size={13} weight="bold" />
            New post
          </button>
        </form>
      </div>

      {/* Counts describe the whole library, not the filtered view, and each one is the filter that
          isolates it — the fastest route to "what still needs me" is clicking the number. */}
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs">
        <span className="font-bold text-foreground tabular-nums">
          {summary.total}
        </span>
        <span className="text-foreground/50">
          post{summary.total === 1 ? "" : "s"}
        </span>
        <SummaryLink
          count={summary.published}
          label="published"
          status="PUBLISHED"
        />
        <SummaryLink count={summary.drafts} label="drafts" status="DRAFT" />
        <SummaryLink
          count={summary.inReview}
          label="in review"
          status="IN_REVIEW"
        />
        <SummaryLink
          count={summary.scheduled}
          label="scheduled"
          status="SCHEDULED"
        />
        {summary.needsReview > 0 && (
          <>
            <Separator />
            <span className="flex items-center gap-1.5 text-warning">
              <span className="size-1.5 rounded-full bg-warning" />
              <span className="font-bold tabular-nums">
                {summary.needsReview}
              </span>
              <span className="text-warning/80">
                awaiting translation review
              </span>
            </span>
          </>
        )}
      </div>

      <PostFilters
        authors={authors}
        categories={categories}
        locales={localeOptions}
      />

      <PostTable isFiltered={isFiltered} posts={items.map(toRow)} />

      {(meta.totalPages > 1 || isFiltered) && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-foreground/50 text-xs">
          <span>
            {isFiltered
              ? `${meta.total} of ${summary.total} posts match`
              : `${meta.total} post${meta.total === 1 ? "" : "s"}`}
            {meta.totalPages > 1 &&
              ` · page ${meta.page} of ${meta.totalPages}`}
          </span>

          {meta.totalPages > 1 && (
            <div className="flex gap-1.5">
              <PageLink
                href={pageHref(page - 1)}
                isDisabled={page <= 1}
                label="Previous"
              />
              <PageLink
                href={pageHref(page + 1)}
                isDisabled={page >= meta.totalPages}
                label="Next"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const Separator = () => (
  <span aria-hidden className="mx-1.5 text-foreground/20">
    ·
  </span>
);

/// A zero is rendered rather than hidden — "0 drafts" is information, and a row whose parts come
/// and go is harder to read at a glance than one that always says the same things.
function SummaryLink({
  count,
  label,
  status,
}: {
  count: number;
  label: string;
  status: Post["status"];
}) {
  return (
    <>
      <Separator />
      <Link
        className="flex items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors hover:text-foreground"
        href={`/posts?status=${status}` as Route}
      >
        <span
          className={cn(
            "font-bold tabular-nums",
            count > 0 ? "text-foreground/80" : "text-foreground/30",
          )}
        >
          {count}
        </span>
        <span className="text-foreground/50">{label}</span>
      </Link>
    </>
  );
}

function PageLink({
  href,
  isDisabled,
  label,
}: {
  href: Route;
  isDisabled: boolean;
  label: string;
}) {
  if (isDisabled)
    return (
      <span className="cursor-not-allowed rounded-md border border-border/40 px-3 py-1.5 font-medium text-foreground/25 text-xs">
        {label}
      </span>
    );

  return (
    <Link
      className="rounded-md border border-border/50 px-3 py-1.5 font-medium text-foreground/80 text-xs transition-colors hover:border-accent/40 hover:text-foreground"
      href={href}
    >
      {label}
    </Link>
  );
}
