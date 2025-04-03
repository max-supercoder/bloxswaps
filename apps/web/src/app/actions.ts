// Server actions file for authenticated API requests
'use server';

import {
  SiteInventoryApiResponse,
  SiteInventoryResponse,
  UserInventoryApiResponse,
  UserInventoryResponse,
} from '@web/src/@types/api.responses';
import axios from 'axios';
import { cookies } from 'next/headers';

// Create an API client specifically for server actions
const serverApi = axios.create({
  baseURL: 'https://426b02044643.ngrok.app',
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
    throw error;
  }
};

// Server actions for API requests
export async function getInventory(): Promise<SiteInventoryResponse> {
  try {
    const { data } = await serverApi.get<SiteInventoryApiResponse>('inventory');
    return data.data;
  } catch (error) {
    console.error('Error fetching inventory:', error);
    throw error;
  }
}

export async function getUserInventory(): Promise<UserInventoryResponse> {
  try {
    const cookieString = await getAuthCookies();
    const { data } = await serverApi.get<UserInventoryApiResponse>('inventory/user', {
      headers: {
        Cookie: cookieString,
      },
    });
    return data.data;
  } catch (error) {
    console.error('Error fetching user inventory:', error);
    throw error;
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
    throw error;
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
    throw error;
  }
}
