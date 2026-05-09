import { useQuery, useQueryClient } from "@tanstack/react-query";
import { inventory } from "@web/src/lib/api/inventory";
import {
  getLastSyncedAt,
  readSiteItemsMap,
  type SiteItemMeta,
  writeSiteItemsMap,
} from "@web/src/lib/cache/site-items-store";
import { useCallback } from "react";

const FRESH_TTL_MS = 24 * 60 * 60 * 1000;
const EMPTY_MAP: ReadonlyMap<string, SiteItemMeta> = new Map();

export const siteItemsKeys = {
  all: ["site-items"] as const,
  map: () => [...siteItemsKeys.all, "map"] as const,
};

async function fetchAndCache(): Promise<Map<string, SiteItemMeta>> {
  const fresh = await inventory.getItems();
  await writeSiteItemsMap(fresh);
  return new Map(fresh.map((item) => [item.id, item] as const));
}

async function loadSiteItemsMap(): Promise<Map<string, SiteItemMeta>> {
  const cached = await readSiteItemsMap();
  const lastSyncedAt = await getLastSyncedAt();
  const isFresh =
    lastSyncedAt != null && Date.now() - lastSyncedAt < FRESH_TTL_MS;
  if (cached.size > 0 && isFresh) return cached;
  return fetchAndCache();
}

export function useSiteItemsMap(): ReadonlyMap<string, SiteItemMeta> {
  // staleTime mirrors the IDB TTL: queryFn short-circuits to IDB while fresh,
  // and TanStack will re-invoke it on focus once the window passes.
  const query = useQuery({
    queryKey: siteItemsKeys.map(),
    queryFn: loadSiteItemsMap,
    staleTime: FRESH_TTL_MS,
    refetchOnWindowFocus: true,
  });
  return query.data ?? EMPTY_MAP;
}

export function useRefreshSiteItems() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.fetchQuery({
      queryKey: siteItemsKeys.map(),
      queryFn: fetchAndCache,
      staleTime: 0,
    });
  }, [queryClient]);
}
