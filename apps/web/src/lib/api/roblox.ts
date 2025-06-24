import axios from 'axios';

// Roblox API types
export interface RobloxUser {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  hasVerifiedBadge?: boolean;
  avatarHeadShotUrl?: string;
  created?: string;
  isBanned?: boolean;
  externalAppDisplayName?: string;
}

export interface RobloxSearchResponse {
  previousPageCursor?: string;
  nextPageCursor?: string;
  data: RobloxUser[];
}

export interface RobloxUserDetailsResponse {
  description: string;
  created: string;
  isBanned: boolean;
  externalAppDisplayName?: string;
  hasVerifiedBadge: boolean;
  id: number;
  name: string;
  displayName: string;
}

export interface RobloxAvatarResponse {
  data: Array<{
    targetId: number;
    targetType: string;
    imageUrl: string;
    state: string;
  }>;
}

// Roblox API endpoints
const ROBLOX_API_BASE = 'https://users.roproxy.com/v1';
const ROBLOX_THUMBNAILS_API = 'https://thumbnails.roproxy.com/v1';

// Search for users by username/display name
export async function searchRobloxUsers(query: string, limit = 10): Promise<RobloxUser[]> {
  try {
    if (!query || query.length < 2) {
      return [];
    }

    const response = await axios.get<RobloxSearchResponse>(`${ROBLOX_API_BASE}/users/search`, {
      params: {
        keyword: query,
        limit: Math.min(limit, 25), // Roblox API limit
      },
      timeout: 5000,
    });

    return response.data.data;
  } catch (error) {
    throw createRobloxApiError('Failed to search Roblox users', error);
  }
}

// Get detailed user information
export async function getRobloxUserDetails(userId: string): Promise<RobloxUserDetailsResponse> {
  try {
    const response = await axios.get<RobloxUserDetailsResponse>(
      `${ROBLOX_API_BASE}/users/${userId}`,
      {
        timeout: 5000,
      }
    );

    return response.data;
  } catch (error) {
    throw createRobloxApiError('Failed to get user details', error);
  }
}

// Get user avatar headshot
export async function getRobloxUserAvatar(
  userId: string,
  size: '48x48' | '60x60' | '150x150' = '150x150'
): Promise<string | null> {
  try {
    const response = await axios.get<RobloxAvatarResponse>(
      `${ROBLOX_THUMBNAILS_API}/users/avatar-headshot`,
      {
        params: {
          userIds: userId,
          size,
          format: 'Png',
          isCircular: false,
        },
        timeout: 5000,
      }
    );

    const avatar = response.data.data[0];
    return avatar?.state === 'Completed' ? avatar.imageUrl : null;
  } catch (error) {
    console.error('Failed to get Roblox user avatar:', error);
    return null;
  }
}

// Enhanced search with additional user information
export async function searchRobloxUsersEnhanced(query: string, limit = 10): Promise<RobloxUser[]> {
  try {
    const basicUsers = await searchRobloxUsers(query, limit);

    // Get enhanced details for each user (in parallel)
    const enhancedUsers = await Promise.allSettled(
      basicUsers.map(async (user) => {
        try {
          const [details, avatarUrl] = await Promise.all([
            getRobloxUserDetails(user.id),
            getRobloxUserAvatar(user.id),
          ]);

          return {
            ...user,
            description: details.description,
            created: details.created,
            hasVerifiedBadge: details.hasVerifiedBadge,
            isBanned: details.isBanned,
            avatarHeadShotUrl: avatarUrl || undefined,
          };
        } catch (error) {
          // Return basic user info if enhanced details fail
          return user;
        }
      })
    );

    // Filter out failed requests and return successful ones
    return enhancedUsers
      .filter(
        (result): result is PromiseFulfilledResult<RobloxUser> => result.status === 'fulfilled'
      )
      .map((result) => result.value);
  } catch (error) {
    throw createRobloxApiError('Failed to search enhanced Roblox users', error);
  }
}

// Validate Roblox username format
export function isValidRobloxUsername(username: string): boolean {
  // Roblox username rules:
  // - 3-20 characters
  // - Can contain letters, numbers, and underscores
  // - Cannot start or end with underscore
  // - Cannot have consecutive underscores
  const usernameRegex = /^[a-zA-Z0-9]([a-zA-Z0-9_]*[a-zA-Z0-9])?$/;
  return username.length >= 3 && username.length <= 20 && usernameRegex.test(username);
}

// Error handling utility
function createRobloxApiError(message: string, originalError?: any): Error {
  const error = new Error(message);
  if (originalError) {
    console.error('Roblox API Error:', originalError);
  }
  return error;
}
