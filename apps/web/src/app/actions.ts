// Server actions file for authenticated API requests
'use server';

import {
  InventoryItem,
  ItemResponseApiResponse,
  SiteInventoryApiResponse,
  SiteInventoryResponse,
  UserInventoryApiResponse,
  UserInventoryResponse,
} from '@web/src/@types/api.responses';
import axios, { isAxiosError } from 'axios';
import { cookies } from 'next/headers';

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
    throw error;
  }
};

// Server actions for API requests
export async function getInventory(): Promise<SiteInventoryResponse> {
  try {
    const { data } = await serverApi.get<SiteInventoryApiResponse>('items');
    return data.data;
  } catch (error) {
    console.error('Error fetching inventory:', error);
    throw error;
  }
}

export async function getItems(): Promise<InventoryItem[]> {
  try {
    const { data } = await serverApi.get<ItemResponseApiResponse>('items');
    return data.data;
  } catch (error) {
    console.error('Error fetching items:', error);
    throw error;
  }
}

export async function getUserInventory(): Promise<UserInventoryResponse> {
  try {
    // Get the specific session cookie
    const sessionCookie = await cookies();
    const sessionCookieValue = sessionCookie.get('bloxswaps.sid')?.value;
    const sessionCookieName = sessionCookie.get('bloxswaps.sid')?.name;

    if (!sessionCookie) {
      throw new Error('Session cookie (bloxswaps.sid) not found');
    }

    // Construct the Cookie header manually
    const cookieHeader = `${sessionCookieName}=${sessionCookieValue}`;

    const { data } = await serverApi.get<UserInventoryApiResponse>('inventory/user', {
      headers: {
        Cookie: cookieHeader, // Send only the session cookie
      },
    });
    return data.data;
  } catch (error) {
    if (isAxiosError(error)) {
      console.error('API Error Response Data:', error.response?.data);
      console.error('API Error Response Status:', error.response?.status);
    } else {
      console.error('Non-API Error:', error);
    }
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
