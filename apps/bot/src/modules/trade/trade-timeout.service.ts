import { forwardRef, Inject, Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { TaskManagerService } from "../task/task-manager.service";
import { TradeTimeoutTask } from "../task/trade-timeout.task";
import type { GameSessionManagerService } from "../websocket/game-session-manager.service";
import { TradeService } from "./trade.service";

/**
 * Trade Timeout Service
 * Manages trade timeout tasks and handles race conditions between completion and cancellation
 */
@Injectable()
export class TradeTimeoutService {
  private readonly logger = new Logger(TradeTimeoutService.name);
  private readonly taskManager: TaskManagerService;

  constructor(
    @Inject(forwardRef(() => TaskManagerService))
    taskManager: TaskManagerService,
    private readonly tradeService: TradeService,
    private readonly prisma: PrismaService,
  ) {
    this.taskManager = taskManager;
  }

  /**
   * Start timeout monitoring for a trade
   */
  async startTradeTimeout(
    botTradeId: number,
    userId: string,
    botId: string,
    timeoutSeconds: number,
    gameSessionManager: GameSessionManagerService,
  ): Promise<void> {
    try {
      this.logger.log(
        `Starting timeout monitoring for bot trade ${botTradeId} (${timeoutSeconds}s)`,
      );

      const timeoutTask = TradeTimeoutTask.createForTrade(
        botTradeId,
        userId,
        botId,
        timeoutSeconds,
        this.tradeService,
        gameSessionManager,
        this.prisma,
      );

      // Execute the timeout task in the background (don't await)
      this.taskManager.executeTask(timeoutTask).catch((error) => {
        this.logger.error(
          `Trade timeout task execution error for bot trade ${botTradeId}:`,
          error,
        );
      });

      this.logger.log(`Trade timeout task created for bot trade ${botTradeId}`);
    } catch (error) {
      this.logger.error(
        `Error starting trade timeout for bot trade ${botTradeId}:`,
        error,
      );
    }
  }

  /**
   * Cancel timeout monitoring for a trade (called when trade completes)
   * This prevents race conditions between completion and timeout cancellation
   */
  cancelTradeTimeout(botTradeId: number): boolean {
    const taskId = `trade-timeout-${botTradeId}`;
    const cancelled = this.taskManager.cancelTask(taskId);

    if (cancelled) {
      this.logger.log(
        `Trade timeout cancelled for completed trade ${botTradeId}`,
      );
    } else {
      this.logger.log(
        `Trade timeout task for ${botTradeId} was not found or already completed`,
      );
    }

    return cancelled;
  }

  /**
   * Cleanup method for graceful shutdown
   */
  shutdown(): void {
    const cancelled = this.taskManager.cancelTasksMatching((taskId) =>
      taskId.startsWith("trade-timeout-"),
    );

    this.logger.log(
      `Trade timeout service shutdown: cancelled ${cancelled} timeout tasks`,
    );
  }
}
