import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import {
  RARITY_ORDER,
  type RaritySlug,
  TYPE_SLUGS,
} from "@web/src/app/[locale]/(static)/mm2-values/_utils/categories";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import {
  itemHrefSlug,
  itemSeoName,
  rarityHex,
} from "@web/src/components/value-sheet/utils";
import { Link } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import { getSiteItemsCached } from "@web/src/lib/api/inventory";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import Image from "next/image";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import SitemapFilter from "./_components/SitemapFilter";

export const revalidate = 3600;

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/sitemap">) => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "PAGES.SITEMAP.SEO" });

  const canonical = generateCanonicalUrl(
    "/sitemap",
    locale,
    routing.defaultLocale,
  );
  const languages = generateHreflangAlternates(
    "/sitemap",
    routing.locales,
    routing.defaultLocale,
  );

  return generateSEO({
    title: t("TITLE"),
    description: t("DESC"),
    robots: { index: true, follow: true },
    alternates: { canonical, languages },
    openGraph: { title: t("TITLE"), description: t("DESC"), url: canonical },
    twitter: { title: t("TITLE"), description: t("DESC") },
  });
};

const titleCase = (slug: RaritySlug) =>
  slug.charAt(0).toUpperCase() + slug.slice(1);

// Types with an icon file in public/images/types.
const TYPE_ICONS = new Set(["gun", "knife", "pet", "misc"]);

// Seasonal drops are left off the directory — they aren't part of the rarity ladder.
const EVENT_SLUGS = new Set<RaritySlug>(["christmas", "halloween"]);

function buildTiers(items: ItemDetailsQuantityResponseDto[]) {
  const byRarity = new Map<RaritySlug, ItemDetailsQuantityResponseDto[]>();
  for (const item of items) {
    const slug = item.rarity.toLowerCase() as RaritySlug;
    const bucket = byRarity.get(slug);
    if (bucket) bucket.push(item);
    else byRarity.set(slug, [item]);
  }

  const ladder = new Set<RaritySlug>(RARITY_ORDER);
  const slugs: RaritySlug[] = [
    ...RARITY_ORDER,
    // A rarity the ladder doesn't name still gets a tier rather than vanishing.
    ...[...byRarity.keys()].filter((slug) => !ladder.has(slug)).sort(),
  ].filter((slug) => !EVENT_SLUGS.has(slug));

  return slugs.flatMap((slug) => {
    const tierItems = byRarity.get(slug) ?? [];
    if (tierItems.length === 0) return [];

    const typeCounts = new Map<
      ItemDetailsQuantityResponseDto["type"],
      number
    >();
    for (const item of tierItems) {
      typeCounts.set(item.type, (typeCounts.get(item.type) ?? 0) + 1);
    }

    return [
      {
        slug,
        name: titleCase(slug),
        color: rarityHex(slug),
        items: [...tierItems].sort((a, b) =>
          itemSeoName(a).localeCompare(itemSeoName(b)),
        ),
        types: [...typeCounts.entries()]
          .sort(([aType, a], [bType, b]) => b - a || aType.localeCompare(bType))
          .map(([type, count]) => ({
            type,
            count,
            slug: TYPE_SLUGS.has(type.toLowerCase())
              ? type.toLowerCase()
              : null,
          })),
      },
    ];
  });
}

function TypeIcon({ type }: { type: ItemDetailsQuantityResponseDto["type"] }) {
  const slug = type.toLowerCase();
  if (!TYPE_ICONS.has(slug)) return null;

  const src = `/images/types/${slug}.svg`;
  return (
    <span
      aria-hidden="true"
      className="inline-block size-3.5 shrink-0 bg-muted"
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

export default async function SitemapPage({
  params,
}: PageProps<"/[locale]/sitemap">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return notFound();

  const t = await getTranslations({ locale, namespace: "PAGES.SITEMAP" });

  let items: ItemDetailsQuantityResponseDto[] = [];
  try {
    items = await getSiteItemsCached(3600);
  } catch (e) {
    console.error(e);
    items = [];
  }

  const tiers = buildTiers(items);

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: t("BREADCRUMBS.HOME"), href: "/" },
    { label: t("BREADCRUMBS.SITEMAP"), href: "/sitemap" },
  ];

  return (
    <div>
      <div className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-custom-radial-top"
        />
        <Image
          src="/images/batwing.png"
          alt="batwing"
          width={420}
          height={420}
          aria-hidden="true"
          className="pointer-events-none absolute top-7.5 end-42.5 hidden w-72.5 -rotate-14 drop-shadow-[0_26px_44px_rgba(0,0,0,0.55)] xl:block rtl:rotate-14"
        />
        <Image
          src="/images/knife.png"
          alt="knife"
          width={420}
          height={420}
          aria-hidden="true"
          className="pointer-events-none absolute top-35 end-13 hidden w-50 rotate-16 drop-shadow-[0_20px_34px_rgba(0,0,0,0.55)] xl:block rtl:-rotate-16"
        />

        <div className="relative mx-auto max-w-400 px-4 pt-6 pb-10 sm:px-8">
          <Breadcrumbs items={breadcrumbItems} locale={locale} />

          <h1 className="mt-6 max-w-[40rem] text-4xl font-black uppercase leading-[1.05] tracking-tight text-foreground sm:text-[2.75rem]">
            {t("TITLE_LEAD")}{" "}
            <span className="text-accent">{t("TITLE_TAIL")}</span>
          </h1>

          <p className="mt-4 max-w-[34rem] text-base font-medium leading-relaxed text-muted">
            {t("SUBTITLE")}
          </p>
        </div>
      </div>

      {tiers.length === 0 ? (
        <p className="mx-auto max-w-400 px-4 py-16 text-sm text-muted sm:px-8">
          {t("EMPTY")}
        </p>
      ) : (
        <SitemapFilter
          total={tiers.reduce((sum, tier) => sum + tier.items.length, 0)}
          tiers={tiers.map((tier) => ({
            slug: tier.slug,
            name: tier.name,
            color: tier.color,
            count: tier.items.length,
          }))}
        >
          {tiers.map((tier) => (
            <section
              key={tier.slug}
              id={`tier-${tier.slug}`}
              data-tier-section={tier.slug}
              className="scroll-mt-24 overflow-hidden rounded-lg border border-border bg-overlay shadow-custom"
              // --tier is mixed toward white at every text site so contrast holds.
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
                  {t("ITEMS_COUNT", { count: tier.items.length })}
                </span>

                <div className="ms-auto flex flex-wrap gap-2">
                  {tier.types.map((entry) =>
                    entry.slug ? (
                      <Link
                        key={entry.type}
                        href={{
                          pathname: "/mm2-values/[slug]",
                          params: { slug: entry.slug },
                        }}
                        prefetch={false}
                        className="flex items-center gap-1.5 rounded-sm bg-surface px-2.5 py-1 text-xs font-semibold tabular-nums text-muted transition-colors duration-150 hover:bg-surface-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <TypeIcon type={entry.type} />
                        {entry.type} {entry.count}
                      </Link>
                    ) : (
                      <span
                        key={entry.type}
                        className="flex items-center gap-1.5 rounded-sm bg-surface px-2.5 py-1 text-xs font-semibold tabular-nums text-muted"
                      >
                        <TypeIcon type={entry.type} />
                        {entry.type} {entry.count}
                      </span>
                    ),
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 px-6 pt-4 pb-5.5">
                {tier.items.map((item) => (
                  <Link
                    key={item.id}
                    href={{
                      pathname: "/mm2-values/[slug]",
                      params: { slug: itemHrefSlug(item) },
                    }}
                    prefetch={false}
                    data-item-name={itemSeoName(item).toLowerCase()}
                    className="rounded-md border border-transparent bg-surface px-3 py-1.5 text-sm font-semibold text-foreground transition-colors duration-150 hover:border-[color-mix(in_oklab,var(--tier)_45%,transparent)] hover:bg-surface-secondary hover:text-[color-mix(in_oklab,var(--tier)_75%,white)] active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {itemSeoName(item)}
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </SitemapFilter>
      )}
    </div>
  );
}
