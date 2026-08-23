import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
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
import SitemapDirectory from "./_components/SitemapDirectory";
import { buildTiers } from "./_components/tiers";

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
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-17.5 -end-12.5 h-110 w-135 bg-[url('/images/dot-grid.svg')] bg-[length:440px] bg-right-top bg-no-repeat opacity-[0.06]"
        />
        <Image
          src="/images/batwing.png"
          alt="batwing"
          width={420}
          height={420}
          aria-hidden="true"
          className="pointer-events-none absolute top-5 end-42.5 hidden w-72.5 -rotate-14 drop-shadow-[0_26px_44px_rgba(0,0,0,0.55)] xl:block rtl:rotate-14"
        />
        <Image
          src="/images/knife.png"
          alt="knife"
          width={420}
          height={420}
          aria-hidden="true"
          className="pointer-events-none absolute top-35 end-13 hidden w-50 rotate-16 drop-shadow-[0_20px_34px_rgba(0,0,0,0.55)] xl:block rtl:-rotate-16"
        />

        <div className="relative mx-auto flex max-w-400 flex-col px-4 pt-6 pb-10 sm:px-8 xl:min-h-84">
          <Breadcrumbs items={breadcrumbItems} locale={locale} />

          <div className="xl:my-auto">
            <h1 className="mt-6 max-w-[40rem] text-4xl font-black uppercase leading-[1.05] tracking-tight text-foreground sm:text-[2.75rem]">
              {t("TITLE")}
            </h1>

            <p className="mt-4 max-w-[34rem] text-base font-medium leading-relaxed text-muted">
              {t("SUBTITLE")}
            </p>
          </div>
        </div>
      </div>

      {tiers.length === 0 ? (
        <p className="mx-auto max-w-400 px-4 py-16 text-sm text-muted sm:px-8">
          {t("EMPTY")}
        </p>
      ) : (
        <SitemapDirectory tiers={tiers} />
      )}
    </div>
  );
}
