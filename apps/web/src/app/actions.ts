// Server actions file for authenticated API requests
'use server';

import env from '@web/env.mjs';
import { InventoryItem, ItemResponseApiResponse } from '@web/src/@types/api.responses';
import axios from 'axios';
import { cookies } from 'next/headers';

// Create an API client specifically for server actions
const serverApi = axios.create({
  baseURL: env.NEXT_PUBLIC_API_BASE_URI,
  withCredentials: true,
});

export async function getItems(): Promise<InventoryItem[]> {
  try {
    const { data } = await serverApi.get<ItemResponseApiResponse>('items');
    return data.data;
  } catch (error) {
    console.error('Error fetching items:', error);
    throw error;
  }
}

export async function deleteAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.set('bloxswaps.sid', '', {
    expires: new Date(0),
    maxAge: 0,
  });
}

export async function hasAuthCookie(): Promise<boolean> {
  const cookieStore = await cookies();
  const authCookie = cookieStore.get('bloxswaps.sid');
  return !!authCookie?.value;
}

export async function updateLocaleCookie(locale: string) {
  const cookieStore = await cookies();
  cookieStore.set('NEXT_LOCALE', locale, {
    expires: new Date(Date.now() + 31536000000),
    maxAge: 31536000000,
  });
}
