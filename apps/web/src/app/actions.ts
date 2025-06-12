// Server actions file for authenticated API requests
'use server';

import env from '@web/env.mjs';
import {
  InventoryItem,
  ItemResponseApiResponse,
  UserInventoryApiResponse,
} from '@web/src/@types/api.responses';
import axios from 'axios';
import { cookies } from 'next/headers';

// Helper to forward cookies in server actions
async function serverApiAxios() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('bloxswaps.sid');

  console.log('sessionCookie', sessionCookie);

  return axios.create({
    baseURL: env.NEXT_PUBLIC_API_BASE_URI,
    withCredentials: true,
    headers: {
      Cookie: sessionCookie ? `bloxswaps.sid=${sessionCookie.value}` : '',
    },
  });
}

export async function getItems(): Promise<InventoryItem[]> {
  try {
    const serverApi = await serverApiAxios();
    const { data } = await serverApi.get<ItemResponseApiResponse>('items');
    return data.data;
  } catch (error) {
    console.error('Error fetching items:', error);
    throw error;
  }
}

export async function getUserItems(): Promise<InventoryItem[]> {
  try {
    const serverApi = await serverApiAxios();
    const { data } = await serverApi.get<UserInventoryApiResponse>('inventory');
    return data.data;
  } catch (error) {
    console.error('Error fetching user items:', error);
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
