"use client";

import { Label, ListBox, SearchField, Select } from "@heroui/react";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type {
  AdminAuthorOption,
  AdminCategoryOption,
} from "../../../../lib/admin/posts";

const STATUSES = ["DRAFT", "IN_REVIEW", "SCHEDULED", "PUBLISHED"] as const;

interface FilterOption {
  id: string;
  label: string;
}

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

  const apply = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== "all") params.set(key, value);
    else params.delete(key);
    // Any filter change invalidates the offset — page 3 of the old result set is meaningless.
    params.delete("page");

    router.push(`${pathname}?${params.toString()}` as Route);
  };

  const filter = (
    key: string,
    allLabel: string,
    options: FilterOption[],
    width: string,
  ) => (
    <Select
      className={width}
      onSelectionChange={(selected) => apply(key, String(selected))}
      selectedKey={searchParams.get(key) ?? "all"}
    >
      <Label className="sr-only">{allLabel}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id="all" textValue={allLabel}>
            {allLabel}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {options.map((option) => (
            <ListBox.Item
              id={option.id}
              key={option.id}
              textValue={option.label}
            >
              {option.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <SearchField
        className="min-w-[220px] flex-1"
        defaultValue={searchParams.get("search") ?? ""}
        name="search"
        onSubmit={(value) => apply("search", value)}
      >
        <Label className="sr-only">Search posts</Label>
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input placeholder="Search posts…" />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>

      {filter(
        "authorId",
        "Author: All",
        authors.map((author) => ({ id: author.id, label: author.name })),
        "w-[180px]",
      )}
      {filter(
        "categoryId",
        "Category: All",
        categories.map((category) => ({
          id: category.id,
          label: category.game,
        })),
        "w-[190px]",
      )}
      {filter(
        "locale",
        "Locale: All",
        locales.map((locale) => ({
          id: locale,
          label: locale.toUpperCase(),
        })),
        "w-[150px]",
      )}
      {filter(
        "status",
        "Status: All",
        STATUSES.map((status) => ({
          id: status,
          label: status.replace("_", " "),
        })),
        "w-[165px]",
      )}
    </div>
  );
}
