import noblox from 'noblox.js';
import { kickPlayer } from '../../../bot-management/socials/index.js';
import { ServiceFactory } from '../../../bot-management/socials/utils/service.factory.js';

interface KickOperation {
    userId: string;
    botId: string;
    reason: string;
    timestamp: number;
}

export class KickManager {
    // FIFO queue per user for kick operations with limits
    private kickQueues: Map<string, KickOperation[]> = new Map();
    private processingKicks: Set<string> = new Set();
    private readonly MAX_QUEUE_LENGTH = 1; // Only 1 kick operation allowed per user

    /**
     * Add a kick operation to the user's FIFO queue with length limits
     */
    async queueKickOperation(userId: string, botId: string, reason: string): Promise<void> {
        const operation: KickOperation = {
            userId,
            botId,
            reason,
            timestamp: Date.now()
        };
        
        // testing the block
        try {
            const cookie = ServiceFactory.getInstance().getService('cookieManager').getNextCookie(botId);
            await noblox.kickPlayer(Number(userId), 'apis.roblox.com', { session: cookie?.cookie });
        } catch (error) {
            console.error(`Failed to kick user ${userId} on bot ${botId}:`, error);
        }
        
        // Get or create queue for this user
        if (!this.kickQueues.has(userId)) {
            this.kickQueues.set(userId, []);
        }

        const userQueue = this.kickQueues.get(userId);
        if (!userQueue) return;

        // Check if user already has a kick operation queued
        if (userQueue.length >= this.MAX_QUEUE_LENGTH) {
            return; // Don't add duplicate kick operations
        }

        userQueue.push(operation);

        console.log(`[KICK_QUEUE] Added kick operation for user ${userId} - ${reason}`);

        // Process the queue if not already processing
        if (!this.processingKicks.has(userId)) {
            await this.processKickQueue(userId);
        }
    }

    /**
     * Process the FIFO queue for a specific user
     */
    private async processKickQueue(userId: string): Promise<void> {
        if (this.processingKicks.has(userId)) {
            return; // Already processing this user's queue
        }

        this.processingKicks.add(userId);

        try {
            const userQueue = this.kickQueues.get(userId);
            if (!userQueue || userQueue.length === 0) {
                return;
            }

            while (userQueue.length > 0) {
                const operation = userQueue.shift();
                if (!operation) break; // Safety check

                console.log(`[KICK_QUEUE] Processing kick for user ${operation.userId} - ${operation.reason}`);

                try {
                    await kickPlayer(operation.botId, operation.userId);
                    console.log(`[KICK_QUEUE] Successfully kicked user ${operation.userId}`);
                } catch (error) {
                    console.error(`[KICK_QUEUE] Failed to kick user ${operation.userId}:`, error);
                }

                // Small delay between kicks to prevent overwhelming the system
                if (userQueue.length > 0) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            }

            // Clean up empty queue
            if (userQueue.length === 0) {
                this.kickQueues.delete(userId);
            }
        } finally {
            this.processingKicks.delete(userId);
        }
    }
}

// Export singleton instance
export const kickManager = new KickManager();
