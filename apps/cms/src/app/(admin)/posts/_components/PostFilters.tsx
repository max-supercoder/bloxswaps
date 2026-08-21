"use client";

import { Label, ListBox, SearchField, Select } from "@heroui/react";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { AdminCategoryOption } from "../../../../lib/admin/posts";

const STATUSES = ["DRAFT", "IN_REVIEW", "SCHEDULED", "PUBLISHED"] as const;

/// The only client component on the list page. Filters live in the URL so a filtered list can be
/// linked, reloaded, and rendered on the server.
export function PostFilters({
  categories,
}: {
  categories: AdminCategoryOption[];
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

  return (
    <div className="flex flex-wrap items-end gap-3">
      <SearchField
        defaultValue={searchParams.get("search") ?? ""}
        name="search"
        onSubmit={(value) => apply("search", value)}
      >
        <Label className="text-white/60 text-xs">Search</Label>
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input
            className="w-[260px]"
            placeholder="Title or slug…"
          />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>

      <Select
        className="w-[170px]"
        onSelectionChange={(key) => apply("status", String(key))}
        selectedKey={searchParams.get("status") ?? "all"}
      >
        <Label className="text-white/60 text-xs">Status</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            <ListBox.Item id="all" textValue="All statuses">
              All statuses
              <ListBox.ItemIndicator />
            </ListBox.Item>
            {STATUSES.map((status) => (
              <ListBox.Item id={status} key={status} textValue={status}>
                {status.replace("_", " ")}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      <Select
        className="w-[200px]"
        onSelectionChange={(key) => apply("categoryId", String(key))}
        selectedKey={searchParams.get("categoryId") ?? "all"}
      >
        <Label className="text-white/60 text-xs">Category</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            <ListBox.Item id="all" textValue="All categories">
              All categories
              <ListBox.ItemIndicator />
            </ListBox.Item>
            {categories.map((category) => (
              <ListBox.Item
                id={category.id}
                key={category.id}
                textValue={category.game}
              >
                {category.game}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
    </div>
  );
}
