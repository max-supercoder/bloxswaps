"use client";

import { cn, SearchField } from "@heroui/react";
import type { RaritySlug } from "@web/src/app/[locale]/(static)/mm2-values/_utils/categories";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

// A tier counts as "current" once its top passes under the fixed site header.
const SPY_OFFSET = 96;

interface TierNavItem {
  slug: RaritySlug;
  name: string;
  color: string;
  count: number;
}

interface Props {
  total: number;
  tiers: TierNavItem[];
  children: React.ReactNode;
}

export default function SitemapFilter({ total, tiers, children }: Props) {
  const t = useTranslations("PAGES.SITEMAP");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(total);
  const [activeSlug, setActiveSlug] = useState<RaritySlug | null>(null);

  const needle = query.trim().toLowerCase();

  // The item anchors are server-rendered so they stay in the crawlable HTML;
  // filtering toggles them in place rather than re-rendering the list.
  useEffect(() => {
    let visible = 0;
    for (const section of document.querySelectorAll<HTMLElement>(
      "[data-tier-section]",
    )) {
      let matches = 0;
      for (const item of section.querySelectorAll<HTMLElement>(
        "[data-item-name]",
      )) {
        const hit = !needle || (item.dataset.itemName ?? "").includes(needle);
        item.hidden = !hit;
        if (hit) matches++;
      }
      section.hidden = needle.length > 0 && matches === 0;
      visible += matches;
    }
    setShown(visible);
  }, [needle]);

  useEffect(() => {
    const passed = new Set<RaritySlug>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const slug = (entry.target as HTMLElement).dataset
            .tierSection as RaritySlug;
          if (
            !(entry.target as HTMLElement).hidden &&
            entry.boundingClientRect.top < SPY_OFFSET
          )
            passed.add(slug);
          else passed.delete(slug);
        }

        let current: RaritySlug | null = null;
        for (const tier of tiers) {
          if (passed.has(tier.slug)) current = tier.slug;
        }
        setActiveSlug(current);
      },
      { rootMargin: `-${SPY_OFFSET}px 0px 0px 0px` },
    );

    for (const tier of tiers) {
      const element = document.getElementById(`tier-${tier.slug}`);
      if (element) observer.observe(element);
    }

    return () => observer.disconnect();
  }, [tiers]);

  const clear = () => setQuery("");

  return (
    <>
      <div className="border-b border-border">
        <div className="mx-auto flex max-w-400 flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-8">
          <div className="min-w-0 flex-1 sm:max-w-lg">
            <SearchField
              aria-label={t("SEARCH_LABEL")}
              fullWidth
              value={query}
              onChange={setQuery}
              onClear={clear}
            >
              <SearchField.Group className="flex h-11 items-center rounded-md border border-border bg-surface px-3 shadow-input transition-colors focus-within:border-accent">
                <SearchField.SearchIcon className="ms-0 me-0 size-4 shrink-0 text-muted" />
                <SearchField.Input
                  className="h-full flex-1 bg-transparent px-3 text-sm font-medium text-foreground outline-none placeholder:text-muted"
                  placeholder={t("SEARCH_PLACEHOLDER")}
                />
                <SearchField.ClearButton
                  aria-label={t("CLEAR")}
                  className="me-0 size-7 rounded text-muted transition-colors hover:text-foreground"
                />
              </SearchField.Group>
            </SearchField>
          </div>

          <p className="text-xs font-medium tabular-nums text-muted sm:text-sm">
            {needle
              ? t("MATCH_FILTERED", { shown, total })
              : t("MATCH_TOTAL", { total })}
          </p>
        </div>
      </div>

      {needle.length > 0 && shown === 0 && (
        <div className="mx-auto max-w-400 px-4 pt-8 sm:px-8">
          <div className="flex flex-col items-center gap-2 rounded-lg border border-border bg-overlay px-8 py-14 text-center">
            <p className="text-lg font-bold text-foreground">
              {t("NO_RESULTS_TITLE")}
            </p>
            <p className="text-sm font-medium text-muted">
              {t("NO_RESULTS_BODY")}
            </p>
            <button
              type="button"
              onClick={clear}
              className="mt-3 rounded-md bg-accent px-5 py-2.5 text-sm font-bold text-accent-foreground transition-[filter] duration-150 hover:brightness-110 active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {t("CLEAR")}
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto grid max-w-400 items-start gap-9 px-4 pt-8 pb-20 sm:px-8 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        <aside className="hidden lg:sticky lg:top-24 lg:flex lg:flex-col lg:gap-0.5">
          <p className="px-3 pb-2.5 text-xs font-bold uppercase tracking-[0.08em] text-muted">
            {t("BROWSE_BY_TIER")}
          </p>
          {tiers.map((tier) => (
            <a
              key={tier.slug}
              href={`#tier-${tier.slug}`}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2.5 transition-colors duration-150 hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                activeSlug === tier.slug && "bg-surface",
              )}
            >
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: tier.color,
                  boxShadow: `0 0 8px color-mix(in oklab, ${tier.color} 60%, transparent)`,
                }}
              />
              <span className="flex-1 text-sm font-semibold text-foreground">
                {tier.name}
              </span>
              <span className="text-xs font-semibold tabular-nums text-muted">
                {tier.count}
              </span>
            </a>
          ))}
        </aside>

        <div className="flex min-w-0 flex-col gap-5.5">{children}</div>
      </div>
    </>
  );
}
