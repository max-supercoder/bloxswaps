// Server actions file for authenticated API requests
"use server";

import { AffiliateCodeResponseDto } from "@bloxswaps/dto";
import env from "@web/env.mjs";
import {
  InventoryItem,
  ItemResponseApiResponse,
  SessionApiResponse,
  UserBalanceApiResponse,
  UserInventoryApiResponse,
} from "@web/src/@types/api.responses";
import axios from "axios";
import { cookies } from "next/headers";

// Helper to forward cookies in server actions
async function serverApiAxios() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("bloxswaps.sid");

  return axios.create({
    baseURL: env.NEXT_PUBLIC_API_BASE_URI,
    withCredentials: true,
    headers: {
      Cookie: sessionCookie ? `bloxswaps.sid=${sessionCookie.value}` : "",
    },
  });
}

export async function getItems(): Promise<InventoryItem[]> {
  const serverApi = await serverApiAxios();
  const { data } = await serverApi.get<ItemResponseApiResponse>("items");
  return data.data;
}

export async function getUserItems(): Promise<InventoryItem[]> {
  const serverApi = await serverApiAxios();
  const { data } = await serverApi.get<UserInventoryApiResponse>("inventory");
  return data.data;
}

export async function getSession() {
  const serverApi = await serverApiAxios();
  const { data } = await serverApi.get<SessionApiResponse>("auth/session");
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
  const serverApi = await serverApiAxios();
  const { data } = await serverApi.get<{ data: AffiliateCodeResponseDto }>("affiliate/codes/owned");
  return data.data.code;
}

export async function getUserAppliedCode() {
  const serverApi = await serverApiAxios();
  const { data } = await serverApi.get<{ data: AffiliateCodeResponseDto }>(
    "affiliate/codes/applied",
  );
  return data.data.code;
}

export async function getUserBalance() {
  const serverApi = await serverApiAxios();
  const { data } = await serverApi.get<UserBalanceApiResponse>("user/balance");
  return data.data.siteBalance;
}
