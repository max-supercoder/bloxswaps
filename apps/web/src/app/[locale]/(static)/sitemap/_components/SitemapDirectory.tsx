"use client";

import { cn, SearchField } from "@heroui/react";
import { XIcon } from "@phosphor-icons/react";
import type { RaritySlug } from "@web/src/app/[locale]/(static)/mm2-values/_utils/categories";
import { Link } from "@web/src/i18n/navigation";
import { useTranslations } from "next-intl";
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import {
  countItems,
  matchTiers,
  type SitemapTier,
  type SitemapTypeGroup,
} from "./tiers";

const SPY_OFFSET = 96;

const TYPE_ICONS = new Set(["gun", "knife", "pet", "misc"]);

const tierId = (slug: RaritySlug) => `tier-${slug}`;

interface Props {
  tiers: SitemapTier[];
}

export default function SitemapDirectory({ tiers }: Props) {
  const t = useTranslations("PAGES.SITEMAP");
  const [query, setQuery] = useState("");
  const [activeTypes, setActiveTypes] = useState<
    Partial<Record<RaritySlug, SitemapTypeGroup["type"]>>
  >({});
  const [activeSlug, setActiveSlug] = useState<RaritySlug | null>(null);

  const needle = query.trim().toLowerCase();
  const filtering = needle.length > 0 || Object.keys(activeTypes).length > 0;

  const matches = useMemo(
    () => matchTiers(tiers, needle, activeTypes),
    [tiers, needle, activeTypes],
  );
  const total = useMemo(
    () => countItems(tiers.flatMap((tier) => tier.types)),
    [tiers],
  );
  const shown = useMemo(
    () => matches.reduce((sum, match) => sum + countItems(match.groups), 0),
    [matches],
  );
  const emptySlugs = useMemo(() => {
    if (!filtering) return new Set<RaritySlug>();
    const matched = new Set(matches.map((match) => match.tier.slug));
    return new Set(
      tiers.map((tier) => tier.slug).filter((slug) => !matched.has(slug)),
    );
  }, [tiers, matches, filtering]);

  useEffect(() => {
    const passed = new Set<RaritySlug>();
    const observed = new Map<Element, RaritySlug>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const slug = observed.get(entry.target);
          if (!slug) continue;
          if (entry.boundingClientRect.top < SPY_OFFSET) passed.add(slug);
          else passed.delete(slug);
        }

        let current: RaritySlug | null = null;
        for (const slug of observed.values()) {
          if (passed.has(slug)) current = slug;
        }
        setActiveSlug(current);
      },
      { rootMargin: `-${SPY_OFFSET}px 0px 0px 0px` },
    );

    for (const { tier } of matches) {
      const element = document.getElementById(tierId(tier.slug));
      if (!element) continue;
      observed.set(element, tier.slug);
      observer.observe(element);
    }

    return () => observer.disconnect();
  }, [matches]);

  const clear = () => {
    setQuery("");
    setActiveTypes({});
  };

  const toggleType = (slug: RaritySlug, type: SitemapTypeGroup["type"]) =>
    setActiveTypes(({ [slug]: active, ...rest }) =>
      active === type ? rest : { ...rest, [slug]: type },
    );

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
            {filtering
              ? t("MATCH_FILTERED", { shown, total })
              : t("MATCH_TOTAL", { total })}
          </p>
        </div>
      </div>

      <div className="mx-auto grid max-w-400 items-start gap-9 px-4 pt-8 pb-20 sm:px-8 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        <TierNav
          tiers={tiers}
          activeSlug={activeSlug}
          emptySlugs={emptySlugs}
        />

        <div className="flex min-w-0 flex-col gap-5.5">
          {matches.length === 0 ? (
            <NoResults onClear={clear} />
          ) : (
            matches.map(({ tier, groups }) => (
              <TierSection
                key={tier.slug}
                tier={tier}
                groups={groups}
                activeType={activeTypes[tier.slug]}
                onToggleType={(type) => toggleType(tier.slug, type)}
              />
            ))
          )}
        </div>
      </div>
    </>
  );
}

function TierNav({
  tiers,
  activeSlug,
  emptySlugs,
}: {
  tiers: SitemapTier[];
  activeSlug: RaritySlug | null;
  emptySlugs: Set<RaritySlug>;
}) {
  const t = useTranslations("PAGES.SITEMAP");

  return (
    <aside className="hidden lg:sticky lg:top-24 lg:flex lg:flex-col lg:gap-0.5">
      <p className="px-3 pb-2.5 text-xs font-bold uppercase tracking-[0.08em] text-muted">
        {t("BROWSE_BY_TIER")}
      </p>

      {tiers.map((tier) => {
        const isEmpty = emptySlugs.has(tier.slug);

        return (
          <div
            key={tier.slug}
            className={cn(
              "relative flex items-center gap-2.5 rounded-md px-3 py-2.5 transition-[background-color,opacity] duration-150 hover:bg-surface",
              activeSlug === tier.slug && "bg-surface",
              isEmpty && "pointer-events-none opacity-35",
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
            <a
              href={`#${tierId(tier.slug)}`}
              tabIndex={isEmpty ? -1 : undefined}
              className="flex-1 text-sm font-semibold text-foreground after:absolute after:inset-0 after:rounded-md focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
            >
              {tier.name}
            </a>
            <span className="text-xs font-semibold tabular-nums text-muted">
              {countItems(tier.types)}
            </span>
          </div>
        );
      })}
    </aside>
  );
}

function TierSection({
  tier,
  groups,
  activeType,
  onToggleType,
}: {
  tier: SitemapTier;
  groups: SitemapTypeGroup[];
  activeType: SitemapTypeGroup["type"] | undefined;
  onToggleType: (type: SitemapTypeGroup["type"]) => void;
}) {
  const t = useTranslations("PAGES.SITEMAP");

  return (
    <section
      id={tierId(tier.slug)}
      className="scroll-mt-24 overflow-hidden rounded-lg border border-border bg-overlay shadow-custom"
      style={{ "--tier": tier.color } as CSSProperties}
    >
      <div
        aria-hidden="true"
        className="h-[3px] bg-[linear-gradient(90deg,var(--tier),transparent_70%)]"
      />

      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 bg-[linear-gradient(90deg,color-mix(in_oklab,var(--tier)_9%,transparent),transparent_62%)] px-6 pt-4.5 pb-3.5">
        <h2 className="text-xl font-extrabold tracking-tight text-[color-mix(in_oklab,var(--tier)_75%,white)] sm:text-[1.4375rem]">
          <Link
            href={{
              pathname: "/mm2-values/[slug]",
              params: { slug: tier.slug },
            }}
            prefetch={false}
            aria-label={t("CATEGORY_LINK", { category: tier.name })}
            className="underline-offset-[6px] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            {tier.name}
          </Link>
        </h2>
        <span className="rounded-full bg-[color-mix(in_oklab,var(--tier)_13%,transparent)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[color-mix(in_oklab,var(--tier)_75%,white)]">
          {t("ITEMS_COUNT", { count: countItems(tier.types) })}
        </span>

        <div className="ms-auto flex flex-wrap gap-2">
          {tier.types.map((group) => (
            <TypeBadge
              key={group.type}
              group={group}
              isActive={group.type === activeType}
              onToggle={() => onToggleType(group.type)}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-5 px-6 pt-4 pb-5.5">
        {groups.map((group) => (
          <div key={group.type}>
            <div className="mb-2.5 flex items-center gap-3">
              {group.slug ? (
                <Link
                  href={{
                    pathname: "/mm2-values/[slug]",
                    params: { slug: group.slug },
                  }}
                  prefetch={false}
                  className="text-[11px] font-bold uppercase tracking-[0.09em] text-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {group.type}s
                </Link>
              ) : (
                <span className="text-[11px] font-bold uppercase tracking-[0.09em] text-muted">
                  {group.type}s
                </span>
              )}
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
            </div>

            <ul className="grid grid-cols-2 gap-x-4 gap-y-0.5 md:grid-cols-3 xl:grid-cols-4">
              {group.items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={{
                      pathname: "/mm2-values/[slug]",
                      params: { slug: item.slug },
                    }}
                    prefetch={false}
                    className="-mx-2 flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-foreground/85 transition-colors duration-150 hover:bg-surface hover:text-[color-mix(in_oklab,var(--tier)_75%,white)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                  >
                    <span
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-[var(--tier)]"
                    />
                    <span className="truncate">{item.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function TypeBadge({
  group,
  isActive,
  onToggle,
}: {
  group: SitemapTypeGroup;
  isActive: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onToggle}
      className={cn(
        "flex cursor-pointer items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs tabular-nums ring-1 ring-transparent transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        isActive
          ? "bg-[color-mix(in_oklab,var(--tier)_26%,transparent)] font-bold text-white ring-[color-mix(in_oklab,var(--tier)_60%,transparent)]"
          : "bg-surface font-semibold text-muted hover:bg-surface-secondary hover:text-foreground",
      )}
    >
      {isActive ? (
        <XIcon aria-hidden="true" weight="bold" className="size-3 shrink-0" />
      ) : (
        <TypeIcon type={group.type} />
      )}
      {group.type} {group.items.length}
    </button>
  );
}

function TypeIcon({ type }: { type: SitemapTypeGroup["type"] }) {
  const slug = type.toLowerCase();
  if (!TYPE_ICONS.has(slug)) return null;

  const src = `/images/types/${slug}.svg`;
  return (
    <span
      aria-hidden="true"
      className="inline-block size-3.5 shrink-0 bg-current"
      style={{
        maskImage: `url(${src})`,
        WebkitMaskImage: `url(${src})`,
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
}

function NoResults({ onClear }: { onClear: () => void }) {
  const t = useTranslations("PAGES.SITEMAP");

  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-border bg-overlay px-8 py-14 text-center">
      <p className="text-lg font-bold text-foreground">
        {t("NO_RESULTS_TITLE")}
      </p>
      <p className="text-sm font-medium text-muted">{t("NO_RESULTS_BODY")}</p>
      <button
        type="button"
        onClick={onClear}
        className="mt-3 cursor-pointer rounded-md bg-accent px-5 py-2.5 text-sm font-bold text-accent-foreground transition-[filter] duration-150 hover:brightness-110 active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {t("CLEAR")}
      </button>
    </div>
  );
}
