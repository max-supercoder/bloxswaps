"use client";

import { cn, Dropdown } from "@heroui/react";
import { CaretDownIcon } from "@phosphor-icons/react";
import Image from "next/image";

export interface BlogCategoryOption {
  slug: string;
  title: string;
  href: string;
  iconUrl?: string | null;
}

interface CategoryDropdownProps {
  categories: BlogCategoryOption[];
  activeSlug: string;
  activeTitle: string;
  activeHref: string;
  label: string;
}

const chipClass =
  "inline-flex items-center gap-1.5 rounded-md bg-accent-soft/20 px-3 py-1.5 font-semibold text-coral transition-colors duration-200 hover:bg-accent-soft/50";

export default function CategoryDropdown({
  categories,
  activeSlug,
  activeTitle,
  activeHref,
  label,
}: CategoryDropdownProps) {
  // Nothing to switch between — keep the plain link to this category
  if (categories.length < 2) {
    return (
      <a className={chipClass} href={activeHref}>
        {activeTitle}
      </a>
    );
  }

  return (
    <Dropdown>
      <Dropdown.Trigger
        aria-label={label}
        className={cn(chipClass, "cursor-pointer")}
      >
        {activeTitle}
        <CaretDownIcon className="text-coral/60" size={12} weight="bold" />
      </Dropdown.Trigger>
      <Dropdown.Popover
        className="rounded-lg border border-white/6 bg-overlay p-1"
        placement="bottom start"
      >
        <Dropdown.Menu
          aria-label={label}
          className="max-h-80 min-w-[200px] overflow-auto"
          items={categories}
        >
          {(item) => (
            <Dropdown.Item
              key={item.slug}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-white/80 transition-colors hover:bg-white/5 hover:text-white",
                item.slug === activeSlug && "font-semibold text-coral",
              )}
              href={item.href}
              id={item.slug}
              textValue={item.title}
            >
              {item.iconUrl && (
                <Image
                  alt={item.title}
                  className="size-5 shrink-0 rounded object-cover"
                  height={20}
                  src={item.iconUrl}
                  width={20}
                />
              )}
              <span className="truncate">{item.title}</span>
            </Dropdown.Item>
          )}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
