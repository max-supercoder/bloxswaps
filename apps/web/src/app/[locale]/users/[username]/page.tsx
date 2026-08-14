import type { UserProfileResponseDto } from "@bloxswaps/dto";
import {
  ArrowSquareOutIcon,
  ArrowsLeftRightIcon,
  PackageIcon,
  ShieldSlashIcon,
  TrendUpIcon,
  UserIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react/dist/ssr";
import type { Href } from "@web/data/Navigation";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import JsonLd from "@web/src/components/JsonLd";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { parseInitialPage } from "@web/src/components/ui/pagination/pagination-utils";
import {
  itemHrefSlug,
  itemSeoName,
} from "@web/src/components/value-sheet/utils";
import { routing } from "@web/src/i18n/routing";
import type { Locale } from "@web/src/i18n/utils";
import { ApiError } from "@web/src/lib/api/instance";
import { getPublicProfileServer } from "@web/src/lib/api/user";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import { Decimal } from "decimal.js";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import RadialGlow from "../../_components/common/RadialGlow";
import ErrorState from "./_components/ErrorState";
import ProfileAvatar from "./_components/ProfileAvatar";
import StatCard from "./_components/StatCard";
import PublicProfileClient from "./client";
import { getPagedInventory } from "./utils";

const ICON_SIZE = 40;
const ICON_CLASSNAME = "text-accent min-w-[40px]";

interface PageProps {
  params: Promise<{ locale: Locale; username: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { username, locale } = await params;
  const { page } = await searchParams;
  const t = await getTranslations({ locale, namespace: "PUBLIC_PROFILE.SEO" });

  // Every paginated slice canonicalises back to the profile root, as on /mm2-values.
  const profilePath = `/users/${encodeURIComponent(username)}`;

  return generateSEO({
    title: t("TITLE", { username }),
    description: t("DESCRIPTION", { username }),
    alternates: {
      canonical: generateCanonicalUrl(
        profilePath,
        locale,
        routing.defaultLocale,
      ),
      languages: generateHreflangAlternates(
        profilePath,
        routing.locales,
        routing.defaultLocale,
      ),
    },
    // Paginated slices stay `follow` so item links to /mm2-values/[slug] keep their crawl path.
    robots:
      parseInitialPage(page) > 1
        ? { index: false, follow: true }
        : { index: true, follow: true },
  });
}

export default async function PublicProfilePage({
  params,
  searchParams,
}: PageProps) {
  const { username, locale } = await params;
  const { page } = await searchParams;
  const initialPage = parseInitialPage(page);
  const t = await getTranslations({ locale, namespace: "PUBLIC_PROFILE" });

  let profile: UserProfileResponseDto;
  try {
    profile = await getPublicProfileServer(username);
  } catch (error) {
    const status = error instanceof ApiError ? error.status : undefined;

    if (status === 403)
      return (
        <ErrorState
          accentColor="accent"
          description={t("PRIVATE_DESCRIPTION")}
          icon={
            <ShieldSlashIcon className="h-7 w-7 text-accent" weight="duotone" />
          }
          title={t("PRIVATE_TITLE")}
        />
      );

    if (status === 404)
      return (
        <ErrorState
          accentColor="gray"
          description={t("USER_NOT_FOUND_DESCRIPTION")}
          icon={<UserIcon className="h-7 w-7 text-gray-400" weight="duotone" />}
          title={t("USER_NOT_FOUND")}
        />
      );

    return (
      <ErrorState
        accentColor="yellow"
        description={t("USER_NOT_FOUND_DESCRIPTION")}
        icon={
          <WarningCircleIcon
            className="h-7 w-7 text-yellow-500"
            weight="duotone"
          />
        }
        title={t("USER_NOT_FOUND")}
      />
    );
  }

  const totalInventoryValue = profile.totalInventoryValue
    ? new Decimal(String(profile.totalInventoryValue)).toNumber()
    : 0;
  const totalValueTraded = profile.totalValueTraded
    ? new Decimal(String(profile.totalValueTraded)).toNumber()
    : 0;
  const robloxProfileUrl = profile.robloxUserId
    ? `https://www.roblox.com/users/${profile.robloxUserId}/profile`
    : "https://www.roblox.com";

  const inventory = profile.inventory ?? [];
  const { start, items: pagedInventory } = getPagedInventory(
    inventory,
    initialPage,
  );

  const profileUrl = generateCanonicalUrl(
    `/users/${encodeURIComponent(username)}`,
    locale,
    routing.defaultLocale,
  );
  const displayName = profile.robloxDisplayName || username;

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: t("BREADCRUMBS.HOME"), href: "/" },
    { label: username, href: `/users/${username}` as Href },
  ];

  // No Offer or price fields — MM2 values are in-game numbers, not real currency.
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        url: initialPage > 1 ? `${profileUrl}?page=${initialPage}` : profileUrl,
        inLanguage: locale,
        mainEntity: {
          "@type": "Person",
          name: displayName,
          ...(profile.robloxUsername && {
            alternateName: `@${profile.robloxUsername}`,
          }),
          ...(profile.robloxUserId && {
            identifier: String(profile.robloxUserId),
          }),
          url: profileUrl,
          ...(profile.avatarUrl && { image: profile.avatarUrl }),
        },
      },
      ...(pagedInventory.length
        ? [
            {
              "@type": "ItemList",
              // Default sort is sell price, highest first
              itemListOrder: "https://schema.org/ItemListOrderDescending",
              numberOfItems: pagedInventory.length,
              itemListElement: pagedInventory.map((item, index) => ({
                "@type": "ListItem",
                position: start + index + 1,
                name: itemSeoName(item),
                url: generateCanonicalUrl(
                  `/mm2-values/${itemHrefSlug(item)}`,
                  locale,
                  routing.defaultLocale,
                ),
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <div className="w-full min-h-screen mx-auto px-3 sm:px-6 py-8 relative overflow-visible mt-10">
      <JsonLd data={jsonLd} />
      <RadialGlow className="absolute -top-20 -left-20 w-80 h-80 opacity-15" />
      <RadialGlow className="absolute top-1/3 -right-32 w-96 h-96 opacity-10" />

      <div className="flex flex-col gap-6 w-full max-w-5xl mx-auto relative z-10">
        <Breadcrumbs items={breadcrumbItems} locale={locale} />

        <div className="flex items-center gap-5 animate-slide-fade-in">
          <ProfileAvatar
            alt={t("HEADER.AVATAR_ALT", { name: displayName })}
            avatarUrl={profile.avatarUrl}
            displayName={displayName}
            robloxUserId={profile.robloxUserId}
          />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-3xl font-bold text-white">{displayName}</h1>
              <a
                aria-label={t("HEADER.OPEN_ROBLOX_PROFILE")}
                className="inline-flex items-center justify-center h-7 w-7 rounded-md bg-accent/10 border border-accent/30 text-accent hover:bg-accent/20 transition-colors"
                href={robloxProfileUrl}
                rel="nofollow noreferrer"
                target="_blank"
              >
                <ArrowSquareOutIcon size={14} />
              </a>
            </div>
            {profile.robloxUsername &&
              profile.robloxDisplayName !== profile.robloxUsername && (
                <p className="text-sm text-gray-500 mt-0.5">
                  @{profile.robloxUsername}
                </p>
              )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-slide-fade-in [animation-delay:100ms]">
          <StatCard
            icon={<PackageIcon className={ICON_CLASSNAME} size={ICON_SIZE} />}
            label={t("STATS.TOTAL_INVENTORY_VALUE")}
          >
            <AnimatedNumber
              className="text-2xl font-bold text-white"
              decimals={2}
              duration={1}
              prefix={<CoinIcon className="h-5 w-5 text-accent inline mr-1" />}
              value={totalInventoryValue}
            />
          </StatCard>

          <StatCard
            icon={
              <ArrowsLeftRightIcon
                className={ICON_CLASSNAME}
                size={ICON_SIZE}
              />
            }
            label={t("STATS.COMPLETED_TRADES")}
          >
            <AnimatedNumber
              className="text-2xl font-bold text-white"
              decimals={0}
              duration={1}
              prefix=""
              value={profile.totalCompletedTrades ?? 0}
            />
          </StatCard>

          <StatCard
            icon={<TrendUpIcon className={ICON_CLASSNAME} size={ICON_SIZE} />}
            label={t("STATS.TOTAL_VALUE_TRADED")}
          >
            <AnimatedNumber
              className="text-2xl font-bold text-white"
              decimals={2}
              duration={1}
              prefix={<CoinIcon className="h-5 w-5 text-accent inline mr-1" />}
              value={totalValueTraded}
            />
          </StatCard>
        </div>

        <div className="w-full h-px bg-linear-to-r from-transparent via-accent/30 to-transparent" />

        <div className="animate-slide-fade-in [animation-delay:200ms]">
          <PublicProfileClient
            initialPage={initialPage}
            inventory={inventory}
          />
        </div>
      </div>
    </div>
  );
}
