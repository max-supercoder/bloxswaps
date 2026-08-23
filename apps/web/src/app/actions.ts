"use server";

import { REFRESH_TOKEN_COOKIE_KEY } from "@bloxswaps/common";
import type {
  AffiliateCodeResponseDto,
  InventoryItemDetailsResponseDto,
  ItemDetailsQuantityResponseDto,
  UserResponseDto,
} from "@bloxswaps/dto";
import env from "@web/env.mts";
import axios from "axios";
import { cookies } from "next/headers";

// Server-side requests carry the refresh cookie, not a bearer token - the access token lives in the
// browser's memory and never reaches the server. Only cookie-authenticated routes work from here.
axios.interceptors.request.use(async (req) => {
  const cookieStore = await cookies();
  const refreshCookie = cookieStore.get(REFRESH_TOKEN_COOKIE_KEY);

  if (refreshCookie?.value) {
    req.headers.set(
      "Cookie",
      `${refreshCookie.name}=${refreshCookie.value}`,
      true,
    );
  }
  req.withCredentials = true;
  req.baseURL = env.NEXT_PUBLIC_API_BASE_URI;

  return {
    ...req,
    baseURL: env.NEXT_PUBLIC_API_BASE_URI,
    withCredentials: true,
  };
});

export async function getItems(): Promise<ItemDetailsQuantityResponseDto[]> {
  const { data } =
    await axios.get<ApiResponse<ItemDetailsQuantityResponseDto[]>>("items");
  return data.data;
}

export async function getUserItems(): Promise<
  InventoryItemDetailsResponseDto[]
> {
  const { data } =
    await axios.get<ApiResponse<InventoryItemDetailsResponseDto[]>>(
      "inventory",
    );
  return data.data;
}

// Who the refresh cookie belongs to. Throws when there is no usable session, so callers guard with
// try/catch rather than a null check.
export async function getCurrentUser(): Promise<UserResponseDto> {
  const { data } = await axios.get<ApiResponse<UserResponseDto>>("auth/me");
  return data.data;
}

export async function deleteAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.set(REFRESH_TOKEN_COOKIE_KEY, "", {
    expires: new Date(0),
    maxAge: 0,
  });
}

export async function hasAuthCookie(): Promise<boolean> {
  const cookieStore = await cookies();
  const authCookie = cookieStore.get(REFRESH_TOKEN_COOKIE_KEY);
  return !!authCookie?.value;
}

export async function updateLocaleCookie(locale: string) {
  const cookieStore = await cookies();
  cookieStore.set("NEXT_LOCALE", locale, {
    expires: new Date(Date.now() + 31536000000),
    maxAge: 31536000000,
  });
}

export async function getUserAppliedCode() {
  const { data } = await axios.get<{ data: AffiliateCodeResponseDto }>(
    "affiliate/codes/applied",
  );
  return data.data.code;
}
