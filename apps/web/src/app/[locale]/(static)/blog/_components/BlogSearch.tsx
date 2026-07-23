"use client";

import { SearchField } from "@heroui/react";
import { useRouter } from "@web/src/i18n/navigation";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { matchesSearch } from "../_utils/search";

export interface SearchablePost {
  id: string;
  title: string;
  href: string;
  category?: string | null;
  imageUrl?: string | null;
  imageAlt: string;
  search: string;
}

interface BlogSearchProps {
  posts: SearchablePost[];
  initialQuery: string;
}

const MAX_SUGGESTIONS = 6;

export default function BlogSearch({ posts, initialQuery }: BlogSearchProps) {
  const t = useTranslations("PAGES.BLOG_INDEX.SEARCH");
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Re-sync when the committed query changes under us — browser back/forward.
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const trimmed = query.trim();
  const suggestions = trimmed
    ? posts
        .filter((post) => matchesSearch(post.search, query))
        .slice(0, MAX_SUGGESTIONS)
    : [];

  const showDropdown = open && trimmed.length > 0;

  useEffect(() => {
    if (!showDropdown) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!formRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [showDropdown]);

  // Fires once for both the clear button and Escape — react-aria routes both here.
  const clear = () => {
    setOpen(false);
    if (initialQuery) router.push({ pathname: "/blog" });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    router.push(
      trimmed
        ? { pathname: "/blog", query: { q: trimmed } }
        : { pathname: "/blog" },
    );
    setOpen(false);
  };

  return (
    <form ref={formRef} className="relative" onSubmit={submit}>
      <SearchField
        aria-label={t("PLACEHOLDER")}
        fullWidth
        value={query}
        variant="secondary"
        onChange={(value) => {
          setQuery(value);
          setOpen(value.trim().length > 0);
        }}
        onClear={clear}
      >
        <SearchField.Group className="flex h-14 items-center rounded-xl border border-border bg-overlay px-4 transition-colors hover:border-white/10 focus-within:border-accent/50">
          <SearchField.SearchIcon className="ms-0 me-0 h-5 w-5 shrink-0 text-white/35" />
          <SearchField.Input
            className="h-full flex-1 bg-transparent px-3 text-base text-white outline-none placeholder:text-white/35"
            placeholder={t("PLACEHOLDER")}
            onFocus={() => setOpen(trimmed.length > 0)}
          />
          <SearchField.ClearButton
            aria-label={t("CLEAR")}
            className="me-0 h-7 w-7 rounded text-white/40 transition-colors hover:text-white"
          />
        </SearchField.Group>
      </SearchField>

      {showDropdown && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-surface-tertiary">
          {suggestions.length > 0 ? (
            <ul className="max-h-80 overflow-y-auto py-1">
              {suggestions.map((post) => (
                <li key={post.id}>
                  <Link
                    href={post.href as Route}
                    className="group flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-white/5"
                    onClick={() => setOpen(false)}
                  >
                    <span className="relative h-10 w-14 shrink-0 overflow-hidden rounded-md bg-black/40">
                      {post.imageUrl && (
                        <Image
                          fill
                          alt={post.imageAlt}
                          className="object-cover"
                          sizes="56px"
                          src={post.imageUrl}
                        />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-white group-hover:text-accent-hover">
                        {post.title}
                      </span>
                      {post.category && (
                        <span className="block truncate text-xs text-white/45">
                          {post.category}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-3 text-sm text-white/50">
              {t("NO_SUGGESTIONS")}
            </p>
          )}
          <button
            type="submit"
            className="w-full cursor-pointer border-t border-border px-4 py-3 text-start text-sm font-medium text-accent transition-colors hover:bg-white/5 hover:text-accent-hover"
          >
            {t("SEE_ALL_RESULTS", { query: trimmed })}
          </button>
        </div>
      )}
    </form>
  );
}
