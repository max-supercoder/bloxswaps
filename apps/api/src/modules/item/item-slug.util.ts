import { ItemDetails } from "@bloxswaps/database";

type SluggableItem = Pick<
  ItemDetails,
  "id" | "displayName" | "chroma" | "inGameName" | "type"
>;

function slugifyName(name: string) {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function buildItemSlugMap(items: SluggableItem[]) {
  // base → inGameName → inGameName + type
  const slugMap = new Map<ItemDetails["id"], string>();
  const used = new Set<string>();
  for (const item of items) {
    const base = slugifyName(
      item.chroma ? `chroma ${item.displayName}` : item.displayName,
    );
    let slug = base;
    // first the item's in-game name, then its type (foo -> foo-egg, foo-pet).
    if (used.has(slug) && item.inGameName) slug = slugifyName(item.inGameName);
    if (used.has(slug)) slug = slugifyName(`${item.inGameName} ${item.type}`);
    used.add(slug);
    slugMap.set(item.id, slug);
  }
  return slugMap;
}
