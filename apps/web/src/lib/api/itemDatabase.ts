import type {
  ItemHoldersResponseDto,
  ValueSheetItemResponseDto,
} from "@bloxswaps/dto";
import env from "@web/env.mts";

export async function getValueSheetItemsCached(
  revalidateSeconds = 300,
): Promise<ValueSheetItemResponseDto[]> {
  const res = await fetch(`${env.NEXT_PUBLIC_API_BASE_URI}/items/value-sheet`, {
    next: { revalidate: revalidateSeconds },
    cache: "force-cache",
  });

  if (!res.ok) {
    throw new Error(
      `Failed to fetch item supply: ${res.status} ${res.statusText}`,
    );
  }

  const json = (await res.json()) as ApiResponse<ValueSheetItemResponseDto[]>;
  return json.data ?? [];
}

export async function getItemHoldersCached(
  itemDetailsId: ValueSheetItemResponseDto["id"],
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
