"use server";

import { REFRESH_TOKEN_COOKIE_KEY } from "@bloxswaps/common";
import type {
  AccessTokenResponseDto,
  AffiliateCodeResponseDto,
  InventoryItemDetailsResponseDto,
  ItemDetailsQuantityResponseDto,
} from "@bloxswaps/dto";
import env from "@web/env.mts";
import axios from "axios";
import { cookies } from "next/headers";
import { cache } from "react";
import type { AuthUser } from "../@types/auth";
import { decodeAccessToken } from "../utils/jwt";

// One literal, because the interceptor recognises this call by its url to avoid recursing into it
const REFRESH_ENDPOINT = "auth/refresh";

const api = axios.create({
  baseURL: env.NEXT_PUBLIC_API_BASE_URI,
  withCredentials: true,
  // Matches the browser client. Without it a stalled API holds an RSC render open indefinitely.
  timeout: 10_000,
});

/**
 * A Server Component has no access to the browser's in-memory token, so it buys one with the
 * forwarded refresh cookie. Safe per render only because the API does not rotate refresh tokens —
 * the same one comes back with its TTL slid, so the browser's copy stays valid. cache() keeps a
 * page that reads the user and an authenticated resource to a single exchange.
 */
const getServerAccessToken = cache(
  async (): Promise<AccessTokenResponseDto["accessToken"] | null> => {
    const refreshToken = (await cookies()).get(REFRESH_TOKEN_COOKIE_KEY)?.value;
    if (!refreshToken) return null;

    const { data } = await api.post<ApiResponse<AccessTokenResponseDto>>(
      REFRESH_ENDPOINT,
      undefined,
      { headers: { Cookie: `${REFRESH_TOKEN_COOKIE_KEY}=${refreshToken}` } },
    );
    return data.data.accessToken;
  },
);

api.interceptors.request.use(async (req) => {
  // The call that buys the token must not wait on itself
  if (req.url === REFRESH_ENDPOINT) return req;

  // A failed exchange means no token, not a failed request — public endpoints still work, and
  // authenticated ones get their own 401 from the API rather than this error standing in for it
  const accessToken = await getServerAccessToken().catch(() => null);
  if (accessToken) req.headers.set("Authorization", `Bearer ${accessToken}`);

  return req;
});

export async function getItems(): Promise<ItemDetailsQuantityResponseDto[]> {
  const { data } =
    await api.get<ApiResponse<ItemDetailsQuantityResponseDto[]>>("items");
  return data.data;
}

export async function getUserItems(): Promise<
  InventoryItemDetailsResponseDto[]
> {
  const { data } =
    await api.get<ApiResponse<InventoryItemDetailsResponseDto[]>>("inventory");
  return data.data;
}

/**
 * Who the refresh cookie belongs to, read straight off the token it buys. Null when there is no
 * usable session, so callers guard with a null check rather than a try/catch.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const accessToken = await getServerAccessToken();
    return accessToken ? decodeAccessToken(accessToken) : null;
  } catch {
    return null;
  }
}

export async function updateLocaleCookie(locale: string) {
  const cookieStore = await cookies();
  cookieStore.set("NEXT_LOCALE", locale, {
    expires: new Date(Date.now() + 31536000000),
    maxAge: 31536000000,
  });
}

export async function getUserAffiliateCode() {
  const { data } = await api.get<{ data: AffiliateCodeResponseDto }>(
    "affiliate/codes/owned",
  );
  return data.data.code;
}

export async function getUserAppliedCode() {
  const { data } = await api.get<{ data: AffiliateCodeResponseDto }>(
    "affiliate/codes/applied",
  );
  return data.data.code;
}
