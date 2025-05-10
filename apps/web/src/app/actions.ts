// Server actions file for authenticated API requests
'use server';

import { InventoryItem, ItemResponseApiResponse } from '@web/src/@types/api.responses';
import axios from 'axios';

// Create an API client specifically for server actions
const serverApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URI,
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
