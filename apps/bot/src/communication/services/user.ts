import { prisma } from '@bloxswaps/database';

export const userService = {
    /**
     * Get a user by their Roblox ID
     * @param robloxUserId - The Roblox ID of the user to get
     * @returns The user object if found, otherwise throws an error
     */
    getUser: async (robloxUserId: string) => {
        const user = await prisma.user.findUnique({
            where: {
                robloxUserId
            },
            select: {
                id: true,
                robloxUserId: true,
                robloxUsername: true,
                robloxDisplayName: true,
                roles: true,
            }
        })
        if (!user) {
            throw new Error('User not found');
        }
        return user;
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
                    robloxUserId
                },
                select: {
                    roles: true
                }
            });
            
            return user?.roles?.includes('ADMIN') || false;
        } catch (error) {
            console.error('Error checking admin status:', error);
            return false;
        }
    }
}
