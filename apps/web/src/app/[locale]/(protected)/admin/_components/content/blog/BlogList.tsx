"use client";

import { defaultLocale, locales } from "@bloxswaps/common";
import type { Author, Post, PostTranslation } from "@bloxswaps/database";
import { ContentStatus, TranslationStatus } from "@bloxswaps/database";
import type { PostListItemResponseDto, PostListQueryDto } from "@bloxswaps/dto";
import { Button, Card, cn, SearchField, Spinner } from "@heroui/react";
import { PlusIcon } from "@phosphor-icons/react";
import {
  useAuthorsQuery,
  useCategoriesQuery,
  usePostsQuery,
} from "@web/src/hooks/admin/useContentQueries";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { type Dispatch, type SetStateAction, useState } from "react";
import { useDebounce } from "use-debounce";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";
import { adminRoute } from "../../routes";
import { FIELD_INPUT_CLASS } from "../fields";
import { POST_PAGE_SIZE, SEARCH_DEBOUNCE_MS } from "./constants";
import StatusBadge from "./StatusBadge";

// Filters sit in a wrapping toolbar, so they size to their content rather than the row.
const SELECT_CLASS = cn(FIELD_INPUT_CLASS, "w-auto");

/** Approved locales out of the total that could be translated. */
function TranslationCoverage({
  translations,
}: {
  translations: PostListItemResponseDto["translations"];
}) {
  const approved = translations.filter(
    (translation) => translation.status === TranslationStatus.APPROVED,
  ).length;
  const needsReview = translations.some(
    (translation) =>
      translation.status === TranslationStatus.MACHINE_TRANSLATED,
  );

  return (
    <div className="flex items-center gap-1.5">
      <span
        className={cn(
          "text-xs font-bold tabular-nums",
          approved === locales.length ? "text-success" : "text-white/60",
        )}
      >
        {approved}/{locales.length}
      </span>
      {needsReview && (
        <span
          className="h-1.5 w-1.5 rounded-full bg-warning"
          title="Machine translations awaiting review"
        />
      )}
    </div>
  );
}

// "" is the "no filter" option on every select, so each filter is its model type or unset.
type Filter<T> = T | "";

export default function BlogList() {
  const router = useRouter();
  const [search, setSearch] =
    useState<NonNullable<PostListQueryDto["search"]>>("");
  const [authorId, setAuthorId] = useState<Filter<Author["id"]>>("");
  const [categoryId, setCategoryId] = useState<Filter<Post["categoryId"]>>("");
  const [locale, setLocale] = useState<Filter<PostTranslation["locale"]>>("");
  const [status, setStatus] = useState<Filter<Post["status"]>>("");
  const [page, setPage] = useState(1);

  const [debouncedSearch] = useDebounce(search, SEARCH_DEBOUNCE_MS);

  const { data: authors } = useAuthorsQuery();
  const { data: categories } = useCategoriesQuery();
  const { data, isPending } = usePostsQuery({
    page,
    pageSize: POST_PAGE_SIZE,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(authorId ? { authorId } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(locale ? { locale } : {}),
    ...(status ? { status } : {}),
  });

  const posts = data?.items ?? [];
  const meta = data?.meta;

  const onFilterChange =
    <T extends string>(setter: Dispatch<SetStateAction<Filter<T>>>) =>
    (value: string) => {
      // The select's value is always one of the options rendered from the model's own values.
      setter(value as Filter<T>);
      setPage(1);
    };

  return (
    <motion.div
      animate="show"
      className="flex flex-col gap-4"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <motion.div
        className="flex flex-wrap items-center gap-2"
        variants={ADMIN_ANIMATION_VARIANTS.cardLift}
      >
        <SearchField
          fullWidth
          aria-label="Search posts"
          className="min-w-[220px] flex-1"
          value={search}
          variant="secondary"
          onChange={onFilterChange(setSearch)}
        >
          <SearchField.Group className="flex h-11 items-center rounded-md border border-border/50 bg-background transition-colors focus-within:border-accent/70">
            <SearchField.SearchIcon className="ms-3 h-4 w-4 text-gray-500" />
            <SearchField.Input
              className="min-w-0 flex-1 bg-transparent px-3 text-xs text-white placeholder:text-gray-500/70 outline-none"
              placeholder="Search posts by title or slug..."
            />
            {search ? (
              <SearchField.ClearButton
                aria-label="Clear search"
                className="me-2 h-6 w-6 rounded text-gray-400 transition-colors hover:text-white"
                onPress={() => onFilterChange(setSearch)("")}
              />
            ) : null}
          </SearchField.Group>
        </SearchField>

        <select
          aria-label="Filter by author"
          className={SELECT_CLASS}
          value={authorId}
          onChange={(event) => onFilterChange(setAuthorId)(event.target.value)}
        >
          <option value="">Author: All</option>
          {authors?.map((author) => (
            <option key={author.id} value={author.id}>
              {author.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          className={SELECT_CLASS}
          value={categoryId}
          onChange={(event) =>
            onFilterChange(setCategoryId)(event.target.value)
          }
        >
          <option value="">Category: All</option>
          {categories?.map((category) => (
            <option key={category.id} value={category.id}>
              {category.game}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by locale"
          className={SELECT_CLASS}
          value={locale}
          onChange={(event) => onFilterChange(setLocale)(event.target.value)}
        >
          <option value="">Locale: All</option>
          {locales.map((code) => (
            <option key={code} value={code}>
              {code.toUpperCase()}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          className={SELECT_CLASS}
          value={status}
          onChange={(event) => onFilterChange(setStatus)(event.target.value)}
        >
          <option value="">Status: All</option>
          {Object.values(ContentStatus).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <Button
          className="bg-btn-grad border border-accent text-white"
          onPress={() => router.push(adminRoute("/admin/blog/new"))}
        >
          <PlusIcon size={16} weight="bold" />
          New Post
        </Button>
      </motion.div>

      <motion.div variants={ADMIN_ANIMATION_VARIANTS.cardLift}>
        <Card className="overflow-hidden border border-border/30 bg-overlay">
          <div className="grid grid-cols-[2.4fr_1fr_1fr_0.8fr_0.9fr_0.9fr] gap-3 border-b border-border/30 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-white/50">
            <div>Title</div>
            <div>Author</div>
            <div>Category</div>
            <div>Locales</div>
            <div>Status</div>
            <div>Modified</div>
          </div>

          {isPending && (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          )}

          {!isPending && posts.length === 0 && (
            <div className="py-10 text-center text-sm text-white/50">
              No posts match the current filters.
            </div>
          )}

          {posts.map((post) => {
            // The list shows the source title; a locale filter narrows which
            // posts appear, not which title is displayed.
            const source =
              post.translations.find(
                (translation) => translation.locale === defaultLocale,
              ) ?? post.translations[0];

            return (
              <button
                key={post.id}
                className="grid w-full grid-cols-[2.4fr_1fr_1fr_0.8fr_0.9fr_0.9fr] items-center gap-3 border-b border-border/20 px-4 py-3 text-left transition-colors hover:bg-surface/50"
                type="button"
                onClick={() =>
                  router.push(adminRoute(`/admin/blog/${post.id}`))
                }
              >
                <div className="truncate text-sm font-bold text-white">
                  {source?.title ?? "Untitled"}
                </div>
                <div className="truncate text-sm text-white/70">
                  {post.authors.map((author) => author.name).join(", ")}
                </div>
                <div className="truncate text-sm text-white/70">
                  {post.category.game}
                </div>
                <TranslationCoverage translations={post.translations} />
                <div>
                  <StatusBadge status={post.status} />
                </div>
                <div className="text-xs text-white/50">
                  {new Date(post.updatedAt).toLocaleDateString()}
                </div>
              </button>
            );
          })}
        </Card>
      </motion.div>

      {meta && meta.totalPages > 1 && (
        <motion.div
          className="flex items-center justify-between text-xs text-white/60"
          variants={ADMIN_ANIMATION_VARIANTS.cardLift}
        >
          <span>
            {meta.total} post{meta.total === 1 ? "" : "s"} · page {meta.page} of{" "}
            {meta.totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              isDisabled={meta.page <= 1}
              size="sm"
              variant="ghost"
              onPress={() => setPage((current) => current - 1)}
            >
              Previous
            </Button>
            <Button
              isDisabled={meta.page >= meta.totalPages}
              size="sm"
              variant="ghost"
              onPress={() => setPage((current) => current + 1)}
            >
              Next
            </Button>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
