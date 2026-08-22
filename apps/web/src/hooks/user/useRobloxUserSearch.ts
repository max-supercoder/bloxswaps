import { MIN_MS } from "@bloxswaps/common";
import { useQuery } from "@tanstack/react-query";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";

// Roblox rejects shorter keywords, and it keeps us from firing on the first keystroke
const MIN_KEYWORD_LENGTH = 2;

const robloxUserKeys = {
  all: ["roblox-users"] as const,
  search: (keyword: AdminSearchResultRobloxUser["username"]) =>
    [...robloxUserKeys.all, "search", keyword] as const,
};

async function searchRobloxUsers(
  keyword: AdminSearchResultRobloxUser["username"],
): Promise<AdminSearchResultRobloxUser[]> {
  const response = await fetch(
    `/api/roblox/search?keyword=${encodeURIComponent(keyword)}`,
  );
  if (!response.ok) throw new Error("Failed to search Roblox users");
  return (await response.json()) as AdminSearchResultRobloxUser[];
}

export const useRobloxUserSearch = (
  keyword: AdminSearchResultRobloxUser["username"],
) => {
  const trimmed = keyword.trim();

  return useQuery({
    queryKey: robloxUserKeys.search(trimmed),
    queryFn: () => searchRobloxUsers(trimmed),
    enabled: trimmed.length >= MIN_KEYWORD_LENGTH,
    staleTime: MIN_MS,
  });
};
