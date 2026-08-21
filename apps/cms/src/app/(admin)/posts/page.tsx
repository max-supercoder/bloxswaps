import { Chip, Table } from "@heroui/react";
import type { Route } from "next";
import Link from "next/link";
import { ADMIN_PAGE_SIZE } from "../../../constants/content";
import {
  type AdminPostListItem,
  listCategoryOptions,
  listPosts,
} from "../../../lib/admin/posts";
import { PostFilters } from "./_components/PostFilters";

const STATUS_COLOR = {
  DRAFT: undefined,
  IN_REVIEW: "warning",
  SCHEDULED: "accent",
  PUBLISHED: "success",
} as const;

const DEFAULT_LOCALE = "en";

const formatDate = (value: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(value);

/// The English source is what an editor recognises a post by; a post with no English row is an
/// import artefact, so fall through to whatever it does have rather than rendering a blank cell.
const displayTitle = (post: AdminPostListItem) =>
  (
    post.translations.find(
      (translation) => translation.locale === DEFAULT_LOCALE,
    ) ?? post.translations[0]
  )?.title ?? "Untitled";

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

      {items.length === 0 ? (
        <p className="rounded-lg border border-white/10 px-4 py-10 text-center text-sm text-white/50">
          No posts match these filters.
        </p>
      ) : (
        <Table>
          <Table.ScrollContainer>
            <Table.Content aria-label="Posts" className="min-w-[860px]">
              <Table.Header>
                <Table.Column isRowHeader>Title</Table.Column>
                <Table.Column>Status</Table.Column>
                <Table.Column>Category</Table.Column>
                <Table.Column>Byline</Table.Column>
                <Table.Column>Locales</Table.Column>
                <Table.Column>Updated</Table.Column>
              </Table.Header>
              <Table.Body>
                {items.map((post) => {
                  const approved = post.translations.filter(
                    (translation) => translation.status === "APPROVED",
                  ).length;

                  return (
                    <Table.Row key={post.id}>
                      <Table.Cell>
                        <span className="font-medium">
                          {displayTitle(post)}
                        </span>
                        {post.isFeatured && (
                          <Chip className="ml-2" color="accent">
                            Featured
                          </Chip>
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        <Chip color={STATUS_COLOR[post.status]}>
                          {post.status.replace("_", " ")}
                        </Chip>
                      </Table.Cell>
                      <Table.Cell>{post.category.game}</Table.Cell>
                      <Table.Cell>
                        {post.authors.map((author) => author.name).join(", ") ||
                          "—"}
                      </Table.Cell>
                      <Table.Cell>
                        {approved} / {post.translations.length}
                      </Table.Cell>
                      <Table.Cell>{formatDate(post.updatedAt)}</Table.Cell>
                    </Table.Row>
                  );
                })}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      )}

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
