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
            }
        })
        if (!user) {
            throw new Error('User not found');
        }
        return user;
    }
}
