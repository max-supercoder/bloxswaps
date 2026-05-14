import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { clear, createStore, get, getMany, setMany } from "idb-keyval";

const STORE_NAME = "bloxswaps-site-items";
const META_KEY = "__meta";
const SCHEMA_VERSION = 1;

const store =
  typeof window === "undefined" ? null : createStore(STORE_NAME, "items");

export type SiteItemMeta = Pick<
  ItemDetailsQuantityResponseDto,
  "id" | "displayName" | "image" | "chroma" | "rarity" | "type"
>;

interface CacheMeta {
  schemaVersion: number;
  lastSyncedAt: number;
  ids: string[];
}

function pickMeta(item: ItemDetailsQuantityResponseDto): SiteItemMeta {
  return {
    id: item.id,
    displayName: item.displayName,
    image: item.image,
    chroma: item.chroma,
    rarity: item.rarity,
    type: item.type,
  };
}

export async function readSiteItemsMap(): Promise<Map<string, SiteItemMeta>> {
  if (!store) return new Map();
  const meta = (await get<CacheMeta>(META_KEY, store)) ?? null;
  if (!meta || meta.schemaVersion !== SCHEMA_VERSION) return new Map();
  if (meta.ids.length === 0) return new Map();
  const values = await getMany<SiteItemMeta | undefined>(meta.ids, store);
  const map = new Map<string, SiteItemMeta>();
  for (const value of values) {
    if (value) map.set(value.id, value);
  }
  return map;
}

export async function writeSiteItemsMap(
  items: ItemDetailsQuantityResponseDto[],
): Promise<void> {
  if (!store) return;
  const entries: [string, SiteItemMeta][] = items.map((item) => [
    item.id,
    pickMeta(item),
  ]);
  const meta: CacheMeta = {
    schemaVersion: SCHEMA_VERSION,
    lastSyncedAt: Date.now(),
    ids: items.map((item) => item.id),
  };
  await setMany([...entries, [META_KEY, meta]], store);
}

export async function getLastSyncedAt(): Promise<number | null> {
  if (!store) return null;
  const meta = (await get<CacheMeta>(META_KEY, store)) ?? null;
  if (!meta || meta.schemaVersion !== SCHEMA_VERSION) return null;
  return meta.lastSyncedAt;
}

export async function clearSiteItemsCache(): Promise<void> {
  if (!store) return;
  await clear(store);
}
