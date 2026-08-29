"use client";

import {
  SelectField,
  type SelectOption,
} from "@cms/app/(admin)/_components/fields";
import {
  CONTENT_STATUS_LABELS,
  FIELD_INPUT_CLASS,
  PANEL_CLASS,
} from "@cms/constants/admin";
import type { Post, PostTranslation } from "@cms/generated/client";
import type {
  AdminAuthorOption,
  AdminCategoryOption,
} from "@cms/lib/admin/posts";
import { cn } from "@heroui/react";
import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

/// The empty option's key. react-aria selects a key, and "" is not one — an option has to exist
/// for "no filter" or the control opens with nothing chosen and no way back to it.
const ALL = "all";

const STATUS_OPTIONS: SelectOption[] = [
  { id: ALL, label: "Status: all" },
  ...(Object.entries(CONTENT_STATUS_LABELS) as [Post["status"], string][]).map(
    ([id, label]) => ({ id, label }),
  ),
];

interface ActiveFilter {
  key: string;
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
  locales: PostTranslation["locale"][];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const read = (key: string) => searchParams.get(key) ?? "";

  const apply = (changes: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value && value !== ALL) params.set(key, value);
      else params.delete(key);
    }
    // Any filter change invalidates the offset — page 3 of the old result set is meaningless.
    params.delete("page");

    startTransition(() =>
      router.push(`${pathname}?${params.toString()}` as Route),
    );
  };

  const authorOptions: SelectOption[] = [
    { id: ALL, label: "Author: all" },
    ...authors.map((author) => ({ id: author.id, label: author.name })),
  ];
  const categoryOptions: SelectOption[] = [
    { id: ALL, label: "Category: all" },
    ...categories.map((category) => ({
      id: category.id,
      label: category.name,
    })),
  ];
  const localeOptions: SelectOption[] = [
    { id: ALL, label: "Locale: all" },
    ...locales.map((locale) => ({ id: locale, label: locale.toUpperCase() })),
  ];

  // Named here rather than in the chip: only this component knows that `authorId` is an id whose
  // human name lives in a list it was handed.
  const active: ActiveFilter[] = [
    read("search") && { key: "search", label: `“${read("search")}”` },
    read("authorId") && {
      key: "authorId",
      label:
        authors.find((author) => author.id === read("authorId"))?.name ??
        "Unknown author",
    },
    read("categoryId") && {
      key: "categoryId",
      label:
        categories.find((category) => category.id === read("categoryId"))
          ?.name ?? "Unknown category",
    },
    read("locale") && { key: "locale", label: read("locale").toUpperCase() },
    read("status") && {
      key: "status",
      label:
        CONTENT_STATUS_LABELS[read("status") as Post["status"]] ?? "Unknown",
    },
  ].filter(Boolean) as ActiveFilter[];

  return (
    <div
      className={cn(
        PANEL_CLASS,
        "flex flex-col gap-3 p-3 transition-opacity",
        isPending && "opacity-60",
      )}
    >
      {/* Below lg the five controls cannot sit on one row. They grow to fill whatever row they
          wrap onto rather than leaving dead space beside a half-width select. */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* A form, so Enter submits the way the browser already promises it will, and the icon
            is a real submit button rather than decoration next to a keyboard-only action. */}
        <form
          className="relative flex min-w-0 flex-1 basis-60 items-center"
          onSubmit={(event) => {
            event.preventDefault();
            const field = event.currentTarget.elements.namedItem(
              "search",
            ) as HTMLInputElement;
            apply({ search: field.value.trim() });
          }}
        >
          <input
            aria-label="Search posts"
            className={cn(FIELD_INPUT_CLASS, "pr-9")}
            defaultValue={read("search")}
            key={read("search")}
            name="search"
            placeholder="Search a title or slug"
          />
          <button
            aria-label="Search"
            className="absolute right-1 rounded-md p-2 text-foreground/40 transition-colors hover:text-foreground"
            type="submit"
          >
            <MagnifyingGlassIcon size={14} />
          </button>
        </form>

        <SelectField
          wrapperClassName="min-w-36 flex-1 lg:w-auto lg:flex-none"
          label="Filter by author"
          onChange={(authorId) => apply({ authorId })}
          options={authorOptions}
          value={read("authorId") || ALL}
        />
        <SelectField
          wrapperClassName="min-w-36 flex-1 lg:w-auto lg:flex-none"
          label="Filter by category"
          onChange={(categoryId) => apply({ categoryId })}
          options={categoryOptions}
          value={read("categoryId") || ALL}
        />
        <SelectField
          wrapperClassName="min-w-28 flex-1 lg:w-auto lg:flex-none"
          label="Filter by locale"
          onChange={(locale) => apply({ locale })}
          options={localeOptions}
          value={read("locale") || ALL}
        />
        <SelectField
          wrapperClassName="min-w-32 flex-1 lg:w-auto lg:flex-none"
          label="Filter by status"
          onChange={(status) => apply({ status })}
          options={STATUS_OPTIONS}
          value={read("status") || ALL}
        />
      </div>

      {/* Costs a row only once something is filtered, which is also the only time an editor needs
          to be told why the list is short. */}
      {active.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-border/40 border-t pt-3">
          <span className="mr-0.5 font-bold text-[11px] text-foreground/40 uppercase tracking-wider">
            Filtered by
          </span>
          {active.map((filter) => (
            <button
              className="flex items-center gap-1.5 rounded-full border border-border/50 bg-surface px-2.5 py-1 font-medium text-[11px] text-foreground/80 transition-colors hover:border-accent/40 hover:text-foreground"
              key={filter.key}
              onClick={() => apply({ [filter.key]: "" })}
              type="button"
            >
              {filter.label}
              <XIcon aria-label="Remove filter" size={10} />
            </button>
          ))}
          <button
            className="ml-1 rounded-md px-2 py-1 font-bold text-[11px] text-foreground/50 transition-colors hover:text-accent"
            onClick={() =>
              apply(
                Object.fromEntries(active.map((filter) => [filter.key, ""])),
              )
            }
            type="button"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
