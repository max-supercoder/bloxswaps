import type {
  InventoryItemDetailsResponseDto,
  InventoryRequestBotResponseDto,
  InventoryRequestResponseDto,
  ItemDetailsQuantityResponseDto,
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
  const sample = items[0];
  console.log("[getSiteItemsCached]", {
    apiBase: env.NEXT_PUBLIC_API_BASE_URI,
    status: res.status,
    cacheStatus: res.headers.get("x-vercel-cache") ?? res.headers.get("age"),
    count: items.length,
    withSlug: items.filter((i) => i.slug).length,
    sampleId: sample?.id,
    sampleSlug: sample?.slug,
    sampleKeys: sample ? Object.keys(sample) : [],
  });
  return items;
}
