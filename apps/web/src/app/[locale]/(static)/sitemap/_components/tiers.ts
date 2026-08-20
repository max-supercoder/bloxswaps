import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import {
  RARITY_ORDER,
  type RaritySlug,
  TYPE_SLUGS,
} from "@web/src/app/[locale]/(static)/mm2-values/_utils/categories";
import { itemSeoName, rarityHex } from "@web/src/components/value-sheet/utils";

const EVENT_SLUGS = new Set<RaritySlug>(["christmas", "halloween"]);

export interface SitemapItem {
  id: ItemDetailsQuantityResponseDto["id"];
  slug: ItemDetailsQuantityResponseDto["slug"];
  name: string;
}

export interface SitemapTypeGroup {
  type: ItemDetailsQuantityResponseDto["type"];
  slug: string | null;
  items: SitemapItem[];
}

export interface SitemapTier {
  slug: RaritySlug;
  name: string;
  color: string;
  types: SitemapTypeGroup[];
}

export interface TierMatch {
  tier: SitemapTier;
  groups: SitemapTypeGroup[];
}

const titleCase = (slug: RaritySlug) =>
  slug.charAt(0).toUpperCase() + slug.slice(1);

function groupByType(items: ItemDetailsQuantityResponseDto[]) {
  const byType = new Map<
    ItemDetailsQuantityResponseDto["type"],
    ItemDetailsQuantityResponseDto[]
  >();
  for (const item of items) {
    const bucket = byType.get(item.type);
    if (bucket) bucket.push(item);
    else byType.set(item.type, [item]);
  }

  return [...byType.entries()]
    .map(([type, typeItems]): SitemapTypeGroup => {
      const slug = type.toLowerCase();
      return {
        type,
        slug: TYPE_SLUGS.has(slug) ? slug : null,
        items: typeItems
          .map((item) => ({
            id: item.id,
            slug: item.slug,
            name: itemSeoName(item),
          }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      };
    })
    .sort(
      (a, b) => b.items.length - a.items.length || a.type.localeCompare(b.type),
    );
}

export function buildTiers(
  items: ItemDetailsQuantityResponseDto[],
): SitemapTier[] {
  const byRarity = new Map<RaritySlug, ItemDetailsQuantityResponseDto[]>();
  for (const item of items) {
    const slug = item.rarity.toLowerCase() as RaritySlug;
    const bucket = byRarity.get(slug);
    if (bucket) bucket.push(item);
    else byRarity.set(slug, [item]);
  }

  const ladder = new Set<RaritySlug>(RARITY_ORDER);
  const slugs = [
    ...RARITY_ORDER,
    ...[...byRarity.keys()].filter((slug) => !ladder.has(slug)).sort(),
  ].filter((slug) => !EVENT_SLUGS.has(slug));

  return slugs.flatMap((slug) => {
    const tierItems = byRarity.get(slug) ?? [];
    if (tierItems.length === 0) return [];

    return [
      {
        slug,
        name: titleCase(slug),
        color: rarityHex(slug),
        types: groupByType(tierItems),
      },
    ];
  });
}

export const countItems = (groups: SitemapTypeGroup[]) =>
  groups.reduce((sum, group) => sum + group.items.length, 0);

export function matchTiers(
  tiers: SitemapTier[],
  needle: string,
  activeTypes: Partial<Record<RaritySlug, SitemapTypeGroup["type"]>>,
): TierMatch[] {
  return tiers.flatMap((tier) => {
    const activeType = activeTypes[tier.slug];

    const groups = tier.types.flatMap((group) => {
      if (activeType && group.type !== activeType) return [];
      if (!needle) return [group];

      const items = group.items.filter((item) =>
        item.name.toLowerCase().includes(needle),
      );
      return items.length > 0 ? [{ ...group, items }] : [];
    });

    return groups.length > 0 ? [{ tier, groups }] : [];
  });
}
