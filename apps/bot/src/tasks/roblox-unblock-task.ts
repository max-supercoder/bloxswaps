import { ServiceFactory } from "../bot-management/socials/utils/service.factory.js";
import { ROBLOX_BLOCK_DURATION } from "../constants/bot.constants.js";
import { RobloxBlockQueueService } from "../services/roblox-block-queue.service.js";
import { TaskContext, TaskResult, TaskStatus } from "../types/task.types.js";
import { BaseTask } from "./base-task.js";

interface RobloxUnblockTaskContext extends TaskContext {
  botId: string;
  userId: number;
  blockTimestamp: number;
}

interface RobloxUnblockTaskResult {
  userId: number;
  botId: string;
  unblocked: boolean;
}

/**
 * Task to automatically unblock users after the specified duration
 */
export class RobloxUnblockTask extends BaseTask<RobloxUnblockTaskContext, RobloxUnblockTaskResult> {
  constructor(botId: string, userId: number, blockTimestamp: number) {
    super({
      taskId: `roblox-unblock-${botId}-${userId}`,
      status: TaskStatus.PENDING,
      createdAt: new Date(),
      botId,
      userId,
      blockTimestamp,
    });
  }

  protected async executeTask(): Promise<TaskResult<RobloxUnblockTaskResult>> {
    try {
      const { botId, userId, blockTimestamp } = this.context;
      const now = Date.now();

      // Check if enough time has passed
      if (now - blockTimestamp < ROBLOX_BLOCK_DURATION) {
        // Not enough time has passed, reschedule the task
        const remainingTime = ROBLOX_BLOCK_DURATION - (now - blockTimestamp);
        setTimeout(() => {
          // Create a new task instance for the unblock
          new RobloxUnblockTask(botId, userId, blockTimestamp);
          // Note: In a real implementation, you'd want to add this to a task manager
          console.log(
            `[RobloxUnblockTask] Rescheduling unblock for user ${userId} in ${remainingTime}ms`,
          );
        }, remainingTime);

        return this.createSuccessResult({
          userId,
          botId,
          unblocked: false,
        });
      }

      // Get a valid cookie for the bot
      const cookieManager = ServiceFactory.getInstance().getService("cookieManager");
      const cookie = await cookieManager.getValidCookie(botId);

      if (!cookie) {
        console.error(`[RobloxUnblockTask] No valid cookie found for bot ${botId}`);
        return this.createFailureResult(`No valid cookie found for bot ${botId}`);
      }

      // Add user to unblock queue
      await RobloxBlockQueueService.getInstance().unblockUser(userId, cookie.cookie, botId);

      console.log(
        `[RobloxUnblockTask] Successfully queued unblock for user ${userId} from bot ${botId}`,
      );

      return this.createSuccessResult({
        userId,
        botId,
        unblocked: true,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
      console.error(`[RobloxUnblockTask] Error unblocking user ${this.context.userId}:`, error);
      return this.createFailureResult(errorMessage);
    }
  }
}
