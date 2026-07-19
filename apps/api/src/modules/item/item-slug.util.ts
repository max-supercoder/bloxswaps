import { slugifyName } from "@bloxswaps/common";
import { ItemDetails } from "@bloxswaps/database";
import type { ItemDetailsResponseDto } from "@bloxswaps/dto";

type SluggableItem = Pick<
  ItemDetails,
  "id" | "displayName" | "chroma" | "inGameName" | "type"
>;

export function buildBaseSlug(
  item: Pick<ItemDetails, "displayName" | "chroma">,
): ItemDetailsResponseDto["slug"] {
  return slugifyName(
    item.chroma ? `chroma ${item.displayName}` : item.displayName,
  );
}

export function buildItemSlugMap(items: SluggableItem[]) {
  const slugMap = new Map<ItemDetails["id"], ItemDetailsResponseDto["slug"]>();
  const used = new Set<ItemDetailsResponseDto["slug"]>();
  for (const item of items) {
    let slug = buildBaseSlug(item);
    // first the item's in-game name, then its type (foo -> foo-egg, foo-pet).
    if (used.has(slug) && item.inGameName) slug = slugifyName(item.inGameName);
    if (used.has(slug)) slug = slugifyName(`${item.inGameName} ${item.type}`);
    used.add(slug);
    slugMap.set(item.id, slug);
  }
  return slugMap;
}
