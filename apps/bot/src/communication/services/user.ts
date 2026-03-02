import { prisma } from '@bloxswaps/database';

export const userService = {
  /**
   * Get a user by their Roblox ID
   * @param robloxUsername - The Roblox ID of the user to get
   * @returns The user object if found, otherwise throws an error
   */
  getUser: async (robloxUsername: string) => {
    const user = await prisma.user.findFirst({
      where: {
        robloxUsername: {
          equals: robloxUsername,
        },
      },
      select: {
        id: true,
        robloxUserId: true,
        robloxUsername: true,
        robloxDisplayName: true,
        roles: true,
      },
    });
    return user || null;
  },

  /**
   * Check if a user is an admin
   * @param robloxUserId - The Roblox ID of the user to check
   * @returns True if user is an admin, false otherwise
   */
  isAdmin: async (robloxUserId: string): Promise<boolean> => {
    try {
      const user = await prisma.user.findUnique({
        where: {
          robloxUserId,
        },
        select: {
          roles: true,
        },
      });

      return user?.roles?.includes('ADMIN') || false;
    } catch (error) {
      console.error('Error checking admin status:', error);
      return false;
    }
  },

  isUser: async (robloxUserId: string): Promise<boolean> => {
    const user = await prisma.user.findUnique({
      where: { robloxUserId },
      select: { id: true },
    });
    return user !== null;
  },

  isBanned: async (robloxUserId: string): Promise<boolean> => {
    const ban = await prisma.ban.findFirst({
      where: {
        user: {
          robloxUserId,
        },
      },
    });
    return ban !== null;
  },

  /**
   * Return a Set of robloxUserIds (from the provided list) that are banned.
   * Single query — use this instead of calling isBanned in a loop.
   */
  getBannedUserIds: async (robloxUserIds: string[]): Promise<Set<string>> => {
    if (robloxUserIds.length === 0) return new Set();
    const bans = await prisma.ban.findMany({
      where: { user: { robloxUserId: { in: robloxUserIds } } },
      select: { user: { select: { robloxUserId: true } } },
    });
    return new Set(bans.map((b) => b.user.robloxUserId));
  },
};
