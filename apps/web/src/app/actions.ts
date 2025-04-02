// Server actions file for authenticated API requests
'use server';

import axios, { AxiosError } from 'axios';
import { cookies } from 'next/headers';
import { SiteInventoryResponse, UserInventoryResponse } from './action.types';

// Create an API client specifically for server actions
const serverApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
});

// Helper to get cookies for server-side requests
const getAuthCookies = async () => {
  try {
    // Get all cookies as headers
    const allCookies = await cookies();

    return allCookies.toString();
  } catch (error) {
    console.error('Error getting cookies:', error);
    return '';
  }
};

// Server actions for API requests
export async function getInventory(): Promise<{
  data?: SiteInventoryResponse | null;
  error?: AxiosError | null;
}> {
  try {
    const { data } = await serverApi.get('inventory');
    return { data: data as SiteInventoryResponse };
  } catch (error) {
    console.error('Error fetching inventory:', error);
    return { error: error as AxiosError };
  }
}

export async function getUserInventory(): Promise<{
  data?: UserInventoryResponse | null;
  error?: AxiosError | null;
}> {
  try {
    const { data } = await serverApi.get('inventory/user');
    return { data: data as UserInventoryResponse };
  } catch (error) {
    console.error('Error fetching user inventory:', error);
    return { error: error as AxiosError };
  }
}

// Add more server actions as needed
export async function serverFetch(url: string) {
  try {
    const cookieString = await getAuthCookies();

    const { data } = await serverApi.get(url, {
      headers: {
        Cookie: cookieString,
      },
    });

    return { data };
  } catch (error) {
    console.error(`Error fetching ${url}:`, error);
    return { error };
  }
}

export async function serverPost(url: string, postData: any) {
  try {
    const cookieString = await getAuthCookies();

    const { data } = await serverApi.post(url, postData, {
      headers: {
        Cookie: cookieString,
      },
    });

    return { data };
  } catch (error) {
    console.error(`Error posting to ${url}:`, error);
    return { error };
  }
}
