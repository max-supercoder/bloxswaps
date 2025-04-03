import { RobloxIdentityResponse } from '../app/api/roblox/identity/route';

export const fetchRobloxAvatar = async (userId: string): Promise<string> => {
  if (!userId) return '';

  try {
    const response = await fetch(`/api/roblox/avatar/${userId}`);

    if (response.ok) {
      const data = await response.json();
      return data.imageUrl || '';
    }
  } catch (error) {
    return '';
  }

  return '';
};

export const fetchRobloxIdentity = async (userId: string): Promise<RobloxIdentityResponse> => {
  if (!userId) throw new Error('User ID is required');

  try {
    const response = await fetch(`/api/roblox/identity?userId=${userId}`);

    if (response.ok) {
      const data = await response.json();
      return data;
    }
  } catch (error) {
    throw new Error('Failed to fetch Roblox identity');
  }

  throw new Error('Failed to fetch Roblox identity');
};
