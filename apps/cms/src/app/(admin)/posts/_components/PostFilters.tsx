"use client";

import { cn } from "@heroui/react";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FIELD_INPUT_CLASS } from "../../../../constants/admin";
import type {
  AdminAuthorOption,
  AdminCategoryOption,
} from "../../../../lib/admin/posts";

// Filters sit in a wrapping toolbar, so they size to their content rather than the row.
const SELECT_CLASS = cn(FIELD_INPUT_CLASS, "w-auto");

const STATUSES = ["DRAFT", "IN_REVIEW", "SCHEDULED", "PUBLISHED"] as const;

/// The only client component on the list page. Filters live in the URL so a filtered list can be
/// linked, reloaded, and rendered on the server.
export function PostFilters({
  authors,
  categories,
  locales,
}: {
  authors: AdminAuthorOption[];
  categories: AdminCategoryOption[];
  locales: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const apply = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    // Any filter change invalidates the offset — page 3 of the old result set is meaningless.
    params.delete("page");

    router.push(`${pathname}?${params.toString()}` as Route);
  };

  return (
    <>
      <input
        aria-label="Search posts"
        className={cn(FIELD_INPUT_CLASS, "min-w-[220px] flex-1")}
        defaultValue={searchParams.get("search") ?? ""}
        onKeyDown={(event) => {
          if (event.key === "Enter")
            apply("search", event.currentTarget.value.trim());
        }}
        placeholder="Search posts by title or slug…"
      />

      <select
        aria-label="Filter by author"
        className={SELECT_CLASS}
        onChange={(event) => apply("authorId", event.target.value)}
        value={searchParams.get("authorId") ?? ""}
      >
        <option value="">Author: All</option>
        {authors.map((author) => (
          <option key={author.id} value={author.id}>
            {author.name}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by category"
        className={SELECT_CLASS}
        onChange={(event) => apply("categoryId", event.target.value)}
        value={searchParams.get("categoryId") ?? ""}
      >
        <option value="">Category: All</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.game}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by locale"
        className={SELECT_CLASS}
        onChange={(event) => apply("locale", event.target.value)}
        value={searchParams.get("locale") ?? ""}
      >
        <option value="">Locale: All</option>
        {locales.map((locale) => (
          <option key={locale} value={locale}>
            {locale.toUpperCase()}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by status"
        className={SELECT_CLASS}
        onChange={(event) => apply("status", event.target.value)}
        value={searchParams.get("status") ?? ""}
      >
        <option value="">Status: All</option>
        {STATUSES.map((status) => (
          <option key={status} value={status}>
            {status}
          </option>
        ))}
      </select>
    </>
  );
}
