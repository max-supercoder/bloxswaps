import { ItemRarity } from "@web/src/utils/constants";

export type RaritySlug = Lowercase<`${ItemRarity}`>;

// Rarity slugs that render a category list view instead of an item.
// Stored lowercase so detection works regardless of URL casing.
export const RARITY_SLUGS = new Set<RaritySlug>(
  Object.values(ItemRarity).map((r) => r.toLowerCase() as RaritySlug),
);

// Type slugs map lowercase URL → canonical type name used in item.type and filter state.
// `Misc` is intentionally excluded — it's too broad to be useful as a landing page.
export const TYPE_SLUGS = new Map<string, string>([
  ["gun", "Gun"],
  ["knife", "Knife"],
  ["pet", "Pet"],
]);

// Chroma is absent because it's a flag on the item, not a rarity.
export const RARITY_ORDER: RaritySlug[] = [
  "unique",
  "vintage",
  "ancient",
  "godly",
  "legendary",
  "rare",
  "uncommon",
  "common",
  "christmas",
  "halloween",
];
