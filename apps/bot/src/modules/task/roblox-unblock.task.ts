import { Logger } from "@nestjs/common";
import {
  type TaskContext,
  type TaskResult,
  TaskStatus,
} from "../../common/types/task.types";
import type { RobloxBlockQueueService } from "../roblox/roblox-block-queue.service";
import type { CookieManagerService } from "../social/cookie-manager.service";
import { BaseTask } from "./base.task";

interface RobloxUnblockTaskContext extends TaskContext {
  botId: string;
  userId: number;
}

interface RobloxUnblockTaskResult {
  userId: number;
  botId: string;
  unblocked: boolean;
}

/**
 * Task to automatically unblock users after the specified duration
 */
export class RobloxUnblockTask extends BaseTask<
  RobloxUnblockTaskContext,
  RobloxUnblockTaskResult
> {
  protected override readonly logger = new Logger(RobloxUnblockTask.name);

  private readonly robloxBlockQueueService: Pick<
    RobloxBlockQueueService,
    "unblockUser"
  >;
  private readonly cookieManager: Pick<CookieManagerService, "getValidCookie">;

  constructor(
    botId: string,
    userId: number,
    robloxBlockQueueService: Pick<RobloxBlockQueueService, "unblockUser">,
    cookieManager: Pick<CookieManagerService, "getValidCookie">,
  ) {
    super({
      taskId: `roblox-unblock-${botId}-${userId}`,
      status: TaskStatus.PENDING,
      createdAt: new Date(),
      botId,
      userId,
    });
    this.robloxBlockQueueService = robloxBlockQueueService;
    this.cookieManager = cookieManager;
  }

  protected async executeTask(): Promise<TaskResult<RobloxUnblockTaskResult>> {
    try {
      const { botId, userId } = this.context;

      const cookie = await this.cookieManager.getValidCookie(botId);

      if (!cookie) {
        this.logger.error(
          `[RobloxUnblockTask] No valid cookie found for bot ${botId}`,
        );
        return this.createFailureResult(
          `No valid cookie found for bot ${botId}`,
        );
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
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error occurred";
      this.logger.error(
        `[RobloxUnblockTask] Error unblocking user ${this.context.userId}:`,
        error,
      );
      return this.createFailureResult(errorMessage);
    }
  }
}
