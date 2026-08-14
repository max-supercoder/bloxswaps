import type { User } from "@bloxswaps/database";
import type {
  OwnProfileResponseDto,
  PublicProfileResponseDto,
  UserBalanceResponseDto,
  UserProfileResponseDto,
} from "@bloxswaps/dto";
import env from "@web/env.mts";
import { SSR_FETCH_TIMEOUT_MS } from "@web/src/lib/constants";
import Decimal from "decimal.js";
import { ApiError, api, handleError } from "./instance";

export const user = {
  getBalance: async () => {
    try {
      const response =
        await api.get<ApiResponse<UserBalanceResponseDto>>("/account/balance");
      return new Decimal(response.data.data.siteBalance);
    } catch (error) {
      throw handleError(error, "Failed to fetch user balance");
    }
  },
  getProfile: async () => {
    try {
      const response =
        await api.get<ApiResponse<OwnProfileResponseDto>>("/account/profile");
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch profile");
    }
  },
  getPublicProfile: async (username: User["robloxUsername"]) => {
    try {
      const response = await api.get<ApiResponse<UserProfileResponseDto>>(
        `/users/${username}`,
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch public profile");
    }
  },
  getPublicProfileSetting: async () => {
    try {
      const response = await api.get<ApiResponse<PublicProfileResponseDto>>(
        "/account/profile/public",
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch public profile setting");
    }
  },
  updatePublicProfile: async (publicProfile: User["publicProfile"]) => {
    try {
      const response = await api.patch<ApiResponse<PublicProfileResponseDto>>(
        "/account/profile/public",
        { publicProfile },
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to update public profile");
    }
  },
};

// Throws ApiError carrying the status so the page can tell private (403) from
// no such user (404).
export async function getPublicProfileServer(
  username: User["robloxUsername"],
): Promise<UserProfileResponseDto> {
  const res = await fetch(
    `${env.NEXT_PUBLIC_API_BASE_URI}/users/${encodeURIComponent(username)}`,
    { cache: "no-store", signal: AbortSignal.timeout(SSR_FETCH_TIMEOUT_MS) },
  );

  if (!res.ok)
    throw new ApiError(
      `Failed to fetch profile for ${username}: ${res.statusText}`,
      res.status,
    );

  const json = (await res.json()) as ApiResponse<UserProfileResponseDto>;
  return json.data;
}
