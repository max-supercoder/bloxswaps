import { defaultLocale } from "@bloxswaps/common";
import { ADMIN_PAGE_SIZE } from "@cms/constants/content";
import {
  type AdminPostListItem,
  listAuthorOptions,
  listCategoryOptions,
  listLocaleOptions,
  listPosts,
} from "@cms/lib/admin/posts";
import { Button } from "@heroui/react";
import type { Route } from "next";
import Link from "next/link";
import { PostFilters } from "./_components/PostFilters";
import { type PostRow, PostTable } from "./_components/PostTable";

/**
 * The list shows the source title; a locale filter narrows which posts appear, not which title is
 * displayed. A post with no English row is an import artefact, so fall through to whatever it has.
 */
function toRow(post: AdminPostListItem, localeCount: number): PostRow {
  const source =
    post.translations.find(
      (translation) => translation.locale === defaultLocale,
    ) ?? post.translations[0];

  return {
    id: post.id,
    title: source?.title ?? "Untitled",
    author: post.authors.map((author) => author.name).join(", ") || "—",
    category: post.category.name,
    approvedLocales: post.translations.filter(
      (translation) => translation.status === "APPROVED",
    ).length,
    totalLocales: localeCount,
    needsReview: post.translations.some(
      (translation) => translation.status === "MACHINE_TRANSLATED",
    ),
    status: post.status,
    modified: new Date(post.updatedAt).toLocaleDateString("en-GB"),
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

  const [{ items, meta }, authors, categories, locales] = await Promise.all([
    listPosts({
      page,
      pageSize: ADMIN_PAGE_SIZE,
      search: params.search,
      status: params.status as AdminPostListItem["status"] | undefined,
      authorId: params.authorId,
      categoryId: params.categoryId,
      locale: params.locale,
    }),
    listAuthorOptions(),
    listCategoryOptions(),
    listLocaleOptions(),
  ]);

  const pageHref = (target: number) => {
    const next = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value) as [string, string][],
    );
    next.set("page", String(target));

    return `/posts?${next.toString()}` as Route;
  };

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-bold text-2xl">Blog</h1>

      <div className="flex flex-wrap items-center gap-2.5">
        <PostFilters
          authors={authors}
          categories={categories}
          locales={locales}
        />
        <Link
          className="flex items-center gap-1.5 rounded-md border border-accent bg-accent px-4 py-2.5 font-bold text-accent-foreground text-xs transition-colors hover:bg-accent-hover"
          href={"/posts/new" as Route}
        >
          + New Post
        </Link>
      </div>

      <PostTable posts={items.map((post) => toRow(post, locales.length))} />

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-foreground/60 text-xs">
          <span>
            {meta.total} post{meta.total === 1 ? "" : "s"} · page {meta.page} of{" "}
            {meta.totalPages}
          </span>
          <div className="flex gap-2">
            <PageButton
              disabled={page <= 1}
              href={pageHref(page - 1)}
              label="Previous"
            />
            <PageButton
              disabled={page >= meta.totalPages}
              href={pageHref(page + 1)}
              label="Next"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function PageButton({
  disabled,
  href,
  label,
}: {
  disabled: boolean;
  href: Route;
  label: string;
}) {
  if (disabled)
    return (
      <Button isDisabled size="sm" variant="ghost">
        {label}
      </Button>
    );

  return (
    <Link
      className="rounded-md px-3 py-1.5 font-medium text-xs transition-colors hover:bg-surface/50"
      href={href}
    >
      {label}
    </Link>
  );
}
