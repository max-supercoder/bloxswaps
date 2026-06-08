import { ItemDetails } from "@bloxswaps/database";

type SluggableItem = Pick<
  ItemDetails,
  "id" | "displayName" | "chroma" | "inGameName"
>;

function slugifyName(name: string) {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function baseSlug(displayName: string, chroma: boolean) {
  return slugifyName(chroma ? `chroma ${displayName}` : displayName);
}

export function buildItemSlugMap(items: SluggableItem[]) {
  const map = new Map<string, string>();
  const used = new Set<string>();
  for (const item of items) {
    const base = baseSlug(item.displayName, item.chroma);
    let slug = base;
    if (used.has(slug) && item.inGameName) {
      slug = slugifyName(item.inGameName);
    }
    if (used.has(slug)) {
      let n = 2;
      while (used.has(`${slug}-${n}`)) n++;
      slug = `${slug}-${n}`;
    }
    used.add(slug);
    map.set(item.id, slug);
  }
  return map;
}
