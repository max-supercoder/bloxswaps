import { prisma } from '@bloxswaps/database';
import { Decimal } from 'decimal.js';

export const userService = {
    /**
     * Get a user by their Roblox ID
     * @param userId - The Roblox ID of the user to get
     * @returns The user object if found, otherwise throws an error
     */
    getUser: async (userId: string) => {
        const user = await prisma.user.findUnique({
            where: {
                robloxUserId: userId
            }
        })
        if (!user) {
            throw new Error('User not found');
        }
        return user;
    },



    /**
     * Update a user's balance
     * @param userId - The ID of the user to update
     * @param balance - The new balance to set
     * @returns True if the user was updated, otherwise returns false
     */
    updateUserBalance: async (userId: string, balance: Decimal) => {
        const user = await prisma.user.update({
            where: { id: userId },
            data: { siteBalance: balance }
        })
        if (!user) {
            console.error(`Failed to update user balance for user ${userId}`);
            return false;
        }
        return true;
    }
}
