import { Button } from "@heroui/react";
import type { Route } from "next";
import Link from "next/link";
import { ADMIN_PAGE_SIZE } from "../../../constants/content";
import {
  type AdminPostListItem,
  listAuthorOptions,
  listCategoryOptions,
  listLocaleOptions,
  listPosts,
} from "../../../lib/admin/posts";
import { PostFilters } from "./_components/PostFilters";
import { type PostRow, PostTable } from "./_components/PostTable";

const DEFAULT_LOCALE = "en";

const formatDate = (value: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(value);

/**
 * Which translation the row speaks for: the one being filtered on, else the English source. A post
 * with neither is an import artefact, so fall through to whatever it does have rather than
 * rendering a blank row.
 */
function toRow(post: AdminPostListItem, locale: string | undefined): PostRow {
  const source =
    (locale
      ? post.translations.find((translation) => translation.locale === locale)
      : undefined) ??
    post.translations.find(
      (translation) => translation.locale === DEFAULT_LOCALE,
    ) ??
    post.translations[0];

  return {
    id: post.id,
    title: source?.title ?? "Untitled",
    author: post.authors.map((author) => author.name).join(", ") || "—",
    category: post.category.game,
    locale: source?.locale ?? DEFAULT_LOCALE,
    status: post.status,
    modified: formatDate(post.updatedAt),
    isFeatured: post.isFeatured,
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
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl">Blog</h1>
          <p className="mt-1 text-sm text-white/50">
            {meta.total} post{meta.total === 1 ? "" : "s"}
            {meta.totalPages > 1 &&
              ` · page ${meta.page} of ${meta.totalPages}`}
          </p>
        </div>

        {/* The editor route lands next; typed routes reject a link to one that does not exist. */}
        <Button isDisabled>New Post</Button>
      </div>

      <PostFilters
        authors={authors}
        categories={categories}
        locales={locales}
      />

      <PostTable posts={items.map((post) => toRow(post, params.locale))} />

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <PageLink
            disabled={page <= 1}
            href={pageHref(page - 1)}
            label="← Previous"
          />
          <span className="text-white/50">
            Page {meta.page} of {meta.totalPages}
          </span>
          <PageLink
            disabled={page >= meta.totalPages}
            href={pageHref(page + 1)}
            label="Next →"
          />
        </div>
      )}
    </div>
  );
}

function PageLink({
  disabled,
  href,
  label,
}: {
  disabled: boolean;
  href: Route;
  label: string;
}) {
  if (disabled) return <span className="text-white/20">{label}</span>;

  return (
    <Link className="text-white/70 hover:text-white" href={href}>
      {label}
    </Link>
  );
}
