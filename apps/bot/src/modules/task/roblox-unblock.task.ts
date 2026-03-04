import { Logger } from "@nestjs/common";
import { ROBLOX_BLOCK_DURATION } from "../../constants/bot.constants";
import { type TaskContext, type TaskResult, TaskStatus } from "../../common/types/task.types";
import { BaseTask } from "./base.task";
import type { RobloxBlockQueueService } from "../roblox/roblox-block-queue.service";
import type { CookieManagerService } from "../social/cookie-manager.service";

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
  protected override readonly logger = new Logger(RobloxUnblockTask.name);

  private readonly robloxBlockQueueService: Pick<RobloxBlockQueueService, "unblockUser">;
  private readonly cookieManager: Pick<CookieManagerService, "getValidCookie">;

  constructor(
    botId: string,
    userId: number,
    blockTimestamp: number,
    robloxBlockQueueService: Pick<RobloxBlockQueueService, "unblockUser">,
    cookieManager: Pick<CookieManagerService, "getValidCookie">,
  ) {
    super({
      taskId: `roblox-unblock-${botId}-${userId}`,
      status: TaskStatus.PENDING,
      createdAt: new Date(),
      botId,
      userId,
      blockTimestamp,
    });
    this.robloxBlockQueueService = robloxBlockQueueService;
    this.cookieManager = cookieManager;
  }

  protected async executeTask(): Promise<TaskResult<RobloxUnblockTaskResult>> {
    try {
      const { botId, userId, blockTimestamp } = this.context;
      const now = Date.now();

      if (now - blockTimestamp < ROBLOX_BLOCK_DURATION) {
        const remainingTime = ROBLOX_BLOCK_DURATION - (now - blockTimestamp);
        setTimeout(() => {
          new RobloxUnblockTask(
            botId,
            userId,
            blockTimestamp,
            this.robloxBlockQueueService,
            this.cookieManager,
          );
          this.logger.log(
            `[RobloxUnblockTask] Rescheduling unblock for user ${userId} in ${remainingTime}ms`,
          );
        }, remainingTime);

        return this.createSuccessResult({
          userId,
          botId,
          unblocked: false,
        });
      }

      const cookie = await this.cookieManager.getValidCookie(botId);

      if (!cookie) {
        this.logger.error(`[RobloxUnblockTask] No valid cookie found for bot ${botId}`);
        return this.createFailureResult(`No valid cookie found for bot ${botId}`);
      }

      await this.robloxBlockQueueService.unblockUser(userId, botId);

      this.logger.log(
        `[RobloxUnblockTask] Successfully queued unblock for user ${userId} from bot ${botId}`,
      );

      return this.createSuccessResult({
        userId,
        botId,
        unblocked: true,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
      this.logger.error(`[RobloxUnblockTask] Error unblocking user ${this.context.userId}:`, error);
      return this.createFailureResult(errorMessage);
    }
  }
}
