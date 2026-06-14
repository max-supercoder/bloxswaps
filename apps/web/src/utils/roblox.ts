import type { RobloxIdentityResponse } from "../app/api/roblox/identity/route";

export const MAX_RETRIES = 3;
export const INITIAL_DELAY_MS = 1000;

export async function fetchWithRetry(
  url: string,
  options?: RequestInit,
  retries = MAX_RETRIES,
  delay = INITIAL_DELAY_MS,
): Promise<Response> {
  const response = await fetch(url, options);

  if (response.status === 429 && retries > 0) {
    console.warn(
      `Received 429 from ${url}. Retrying in ${delay}ms... (${retries} retries left)`,
    );
    await new Promise((resolve) => setTimeout(resolve, delay));
    return fetchWithRetry(url, options, retries - 1, delay * 2);
  }

  return response;
}

export const fetchRobloxAvatar = async (userId: string): Promise<string> => {
  if (!userId) return "";

  try {
    const response = await fetch(`/api/roblox/avatar/${userId}`);

    if (response.ok) {
      const data = await response.json();
      return data.imageUrl || "";
    }
  } catch (_error) {
    return "";
  }

  return "";
};

export const fetchRobloxAvatars = async (
  userIds: string[],
): Promise<Record<string, string>> => {
  if (!userIds.length) return {};

  try {
    const response = await fetch(
      `/api/roblox/avatars?userIds=${userIds.join(",")}`,
    );

    if (response.ok) {
      const data = await response.json();
      return data.avatars ?? {};
    }
  } catch (_error) {
    return {};
  }

  return {};
};

export const fetchRobloxIdentityByUsername = async (
  username: string,
): Promise<RobloxIdentityResponse> => {
  const response = await fetch(
    `/api/roblox/identity?username=${encodeURIComponent(username)}`,
  );
  if (!response.ok) throw new Error("Failed to fetch Roblox identity");
  return response.json();
};

export const fetchRobloxIdentity = async (
  userId: string,
): Promise<RobloxIdentityResponse> => {
  if (!userId) throw new Error("User ID is required");

  try {
    const response = await fetch(`/api/roblox/identity?userId=${userId}`);

    if (response.ok) {
      const data = await response.json();
      return data;
    }
  } catch (_error) {
    throw new Error("Failed to fetch Roblox identity");
  }

  throw new Error("Failed to fetch Roblox identity");
};
