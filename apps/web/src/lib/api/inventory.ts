import env from "@web/env.mts";
import type {
  InventoryItem,
  InventoryRequestApiResponse,
  InventoryRequestPollApiResponse,
  ItemResponseApiResponse,
  UserInventoryApiResponse,
} from "../../@types/api.responses";
import { api } from "./instance";

export const inventory = {
  getItems: async () => {
    const response = await api.get<ItemResponseApiResponse>("/items");
    return response.data.data ?? [];
  },
  get: async () => {
    const response = await api.get<UserInventoryApiResponse>("/inventory");
    return response.data.data;
  },
  request: async () => {
    const response =
      await api.post<InventoryRequestApiResponse>("/inventory/request");
    return response.data.data;
  },
  getRequest: async () => {
    const response =
      await api.get<InventoryRequestApiResponse>("/inventory/request");
    return response.data.data;
  },
  getRequestById: async (requestId: string) => {
    const response = await api.get<InventoryRequestPollApiResponse>(
      `/inventory/request/${requestId}`,
    );
    return response.data.data;
  },
};

export async function getSiteItemsCached(
  revalidateSeconds = 3600,
): Promise<InventoryItem[]> {
  const res = await fetch(`${env.NEXT_PUBLIC_API_BASE_URI}/items`, {
    next: { revalidate: revalidateSeconds },
    cache: "force-cache",
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch items: ${res.status} ${res.statusText}`);
  }

  const json = (await res.json()) as ItemResponseApiResponse;
  return json.data ?? [];
}
