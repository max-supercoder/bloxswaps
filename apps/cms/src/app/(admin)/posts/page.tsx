import type { Route } from "next";
import Link from "next/link";
import { ADMIN_PAGE_SIZE } from "../../../constants/content";
import {
  type AdminPostListItem,
  listCategoryOptions,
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

/// The English source is what an editor recognises a post by. A post with no English row is an
/// import artefact, so fall through to whatever it does have rather than rendering a blank cell.
function toRow(post: AdminPostListItem): PostRow {
  const source =
    post.translations.find(
      (translation) => translation.locale === DEFAULT_LOCALE,
    ) ?? post.translations[0];

  return {
    id: post.id,
    title: source?.title ?? "Untitled",
    status: post.status,
    category: post.category.game,
    byline: post.authors.map((author) => author.name).join(", ") || "—",
    approvedLocales: post.translations.filter(
      (translation) => translation.status === "APPROVED",
    ).length,
    totalLocales: post.translations.length,
    updated: formatDate(post.updatedAt),
    isFeatured: post.isFeatured,
  };
}

interface PostsPageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
    categoryId?: string;
  }>;
}

export default async function PostsPage({ searchParams }: PostsPageProps) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  const [{ items, meta }, categories] = await Promise.all([
    listPosts({
      page,
      pageSize: ADMIN_PAGE_SIZE,
      search: params.search,
      status: params.status as AdminPostListItem["status"] | undefined,
      categoryId: params.categoryId,
    }),
    listCategoryOptions(),
  ]);

  const pageHref = (target: number) => {
    const next = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value) as [string, string][],
    );
    next.set("page", String(target));

    return `/posts?${next.toString()}` as Route;
  };

  return (
    <main className="flex flex-col gap-6 px-6 py-8">
      <div className="flex items-baseline justify-between">
        <h1 className="font-semibold text-xl">Posts</h1>
        <span className="text-sm text-white/50">
          {meta.total} post{meta.total === 1 ? "" : "s"}
        </span>
      </div>

      <PostFilters categories={categories} />

      <PostTable posts={items.map(toRow)} />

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
    </main>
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
