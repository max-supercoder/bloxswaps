import type { PrismaService } from "../../../bot/src/modules/prisma/prisma.service";
import type { EventManagerService } from "../../../bot/src/modules/websocket/event-manager.service";
import type { MetricsCollector } from "./collector";

/**
 * Wrap EventManagerService.handleEvent to record timing metrics.
 */
export function instrumentHandlers(
  eventManager: EventManagerService,
  collector: MetricsCollector,
): () => void {
  const original = eventManager.handleEvent.bind(eventManager);

  eventManager.handleEvent = async (
    eventType: any,
    message: any,
    ws: any,
    receivedAt?: number,
  ): Promise<boolean> => {
    const start = performance.now();
    try {
      const result = await original(eventType, message, ws, receivedAt);
      collector.recordHandler({
        eventType,
        botId: message?.botId ?? "unknown",
        durationMs: performance.now() - start,
        success: true,
        timestamp: Date.now(),
      });
      return result;
    } catch (error) {
      collector.recordHandler({
        eventType,
        botId: message?.botId ?? "unknown",
        durationMs: performance.now() - start,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        timestamp: Date.now(),
      });
      // Handlers should not throw (per-bot queue swallows rejections),
      // but if they do we still want the event to be recorded.
      throw error;
    }
  };

  return () => {
    eventManager.handleEvent = original;
  };
}

/**
 * Install Prisma middleware to record query timing metrics.
 */
export function instrumentPrisma(
  prisma: PrismaService,
  collector: MetricsCollector,
): void {
  prisma.$use(async (params, next) => {
    const start = performance.now();
    const result = await next(params);
    collector.recordDbQuery({
      model: params.model ?? "unknown",
      action: params.action,
      durationMs: performance.now() - start,
      timestamp: Date.now(),
    });
    return result;
  });
}
