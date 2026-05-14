import { Injectable, Logger } from "@nestjs/common";

@Injectable()
export class ConcurrencyManagerService {
  private readonly logger = new Logger(ConcurrencyManagerService.name);
  private readonly maxConcurrent = 3;

  async processBatch<T, R>(
    items: T[],
    processFn: (item: T) => Promise<R>,
  ): Promise<R[]> {
    const results: R[] = [];

    for (let i = 0; i < items.length; i += this.maxConcurrent) {
      const batch = items.slice(i, i + this.maxConcurrent);
      const batchResults = await Promise.all(
        batch.map(async (item) => {
          try {
            return await processFn(item);
          } catch (error) {
            this.logger.error(`Error processing item:`, error);
            throw error;
          }
        }),
      );
      results.push(...batchResults);
    }

    return results;
  }
}
