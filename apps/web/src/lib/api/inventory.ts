import type {
  InventoryItemDetailsResponseDto,
  InventoryRequestBotResponseDto,
  InventoryRequestResponseDto,
  ItemDetailsQuantityResponseDto,
  RelatedItemsResponseDto,
} from "@bloxswaps/dto";
import env from "@web/env.mts";
import { api, isNotFound } from "./instance";

export const inventory = {
  getItems: async () => {
    const response =
      await api.get<ApiResponse<ItemDetailsQuantityResponseDto[]>>("/items");
    return response.data.data ?? [];
  },
  get: async () => {
    const response =
      await api.get<ApiResponse<InventoryItemDetailsResponseDto[]>>(
        "/inventory",
      );
    return response.data.data;
  },
  request: async () => {
    const response =
      await api.post<ApiResponse<InventoryRequestBotResponseDto>>(
        "/inventory/request",
      );
    return response.data.data;
  },
  getRequest: async (): Promise<InventoryRequestBotResponseDto | null> => {
    try {
      const response =
        await api.get<ApiResponse<InventoryRequestBotResponseDto>>(
          "/inventory/request",
        );
      return response.data.data;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  },
  getRequestById: async (requestId: string) => {
    const response = await api.get<ApiResponse<InventoryRequestResponseDto>>(
      `/inventory/request/${requestId}`,
    );
    return response.data.data;
  },
};

export async function getSiteItemsCached(
  revalidateSeconds = 3600,
): Promise<ItemDetailsQuantityResponseDto[]> {
  const res = await fetch(`${env.NEXT_PUBLIC_API_BASE_URI}/items`, {
    next: { revalidate: revalidateSeconds },
    cache: "force-cache",
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch items: ${res.status} ${res.statusText}`);
  }

  const json = (await res.json()) as ApiResponse<
    ItemDetailsQuantityResponseDto[]
  >;
  const items = json.data ?? [];
  return items;
}

// Tag shared by every related-items fetch so an admin can invalidate them all
// at once after editing item groups — see revalidateValuePages server action.
export const RELATED_ITEMS_TAG = "related-items";

export async function getRelatedItemsCached(
  itemDetailsId: ItemDetailsQuantityResponseDto["id"],
  revalidateSeconds = 3600,
): Promise<RelatedItemsResponseDto | null> {
  const res = await fetch(
    `${env.NEXT_PUBLIC_API_BASE_URI}/items/${itemDetailsId}/related`,
    {
      next: { revalidate: revalidateSeconds, tags: [RELATED_ITEMS_TAG] },
      cache: "force-cache",
    },
  );

  if (!res.ok) return null;

  const json = (await res.json()) as ApiResponse<RelatedItemsResponseDto>;
  return json.data ?? null;
}
