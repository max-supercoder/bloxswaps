"use server";

import type {
  AffiliateCodeResponseDto,
  InventoryItemDetailsResponseDto,
  ItemDetailsQuantityResponseDto,
  SessionResponseDto,
  UserBalanceResponseDto,
} from "@bloxswaps/dto";
import env from "@web/env.mts";
import axios from "axios";
import { cookies } from "next/headers";

axios.interceptors.request.use(async (req) => {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("bloxswaps.sid");

  if (sessionCookie?.value) {
    req.headers.set(
      "Cookie",
      `${sessionCookie.name}=${sessionCookie.value}`,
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

export async function getSession() {
  const { data } =
    await axios.get<ApiResponse<SessionResponseDto>>("auth/session");
  return data.data;
}

export async function deleteAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.set("bloxswaps.sid", "", {
    expires: new Date(0),
    maxAge: 0,
  });
}

export async function hasAuthCookie(): Promise<boolean> {
  const cookieStore = await cookies();
  const authCookie = cookieStore.get("bloxswaps.sid");
  return !!authCookie?.value;
}

export async function updateLocaleCookie(locale: string) {
  const cookieStore = await cookies();
  cookieStore.set("NEXT_LOCALE", locale, {
    expires: new Date(Date.now() + 31536000000),
    maxAge: 31536000000,
  });
}

export async function getUserAffiliateCode() {
  const { data } = await axios.get<{ data: AffiliateCodeResponseDto }>(
    "affiliate/codes/owned",
  );
  return data.data.code;
}

export async function getUserAppliedCode() {
  const { data } = await axios.get<{ data: AffiliateCodeResponseDto }>(
    "affiliate/codes/applied",
  );
  return data.data.code;
}

export async function getUserBalance() {
  const { data } =
    await axios.get<ApiResponse<UserBalanceResponseDto>>("user/balance");
  return data.data.siteBalance;
}
