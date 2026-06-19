import type {
  ItemHoldersResponseDto,
  ItemSupplyResponseDto,
} from "@bloxswaps/dto";
import env from "@web/env.mts";
import { api, handleError } from "./instance";

export const itemDatabase = {
  getHolders: async (itemDetailsId: ItemSupplyResponseDto["id"]) => {
    try {
      const response = await api.get<ApiResponse<ItemHoldersResponseDto>>(
        `/items/${itemDetailsId}/holders`,
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch item holders");
    }
  },
};

export async function getItemSupplyCached(
  revalidateSeconds = 300,
): Promise<ItemSupplyResponseDto[]> {
  const res = await fetch(`${env.NEXT_PUBLIC_API_BASE_URI}/items/supply`, {
    next: { revalidate: revalidateSeconds },
    cache: "force-cache",
  });

  if (!res.ok) {
    throw new Error(
      `Failed to fetch item supply: ${res.status} ${res.statusText}`,
    );
  }

  const json = (await res.json()) as ApiResponse<ItemSupplyResponseDto[]>;
  return json.data ?? [];
}

export async function getItemHoldersCached(
  itemDetailsId: ItemSupplyResponseDto["id"],
  revalidateSeconds = 300,
): Promise<ItemHoldersResponseDto> {
  const res = await fetch(
    `${env.NEXT_PUBLIC_API_BASE_URI}/items/${itemDetailsId}/holders`,
    {
      next: { revalidate: revalidateSeconds },
      cache: "force-cache",
    },
  );

  if (!res.ok) {
    throw new Error(
      `Failed to fetch item holders: ${res.status} ${res.statusText}`,
    );
  }

  const json = (await res.json()) as ApiResponse<ItemHoldersResponseDto>;
  return json.data;
}
