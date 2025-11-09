/**
 * Concurrency Manager
 * Controls parallel processing with configurable concurrency limits
 */

/**
 * Manager for controlling concurrent operations
 * Processes items in batches to prevent overwhelming external services
 */
export class ConcurrencyManager {
  /**
   * Create a new concurrency manager
   * @param maxConcurrent Maximum number of concurrent operations
   */
  constructor(private maxConcurrent: number = 3) {}

  /**
   * Process an array of items with controlled concurrency
   * @param items Array of items to process
   * @param processFn Function to process each item
   * @returns Array of results in the same order as input items
   */
  async processBatch<T, R>(items: T[], processFn: (item: T) => Promise<R>): Promise<R[]> {
    const results: R[] = [];

    // Process in batches of maxConcurrent size
    for (let i = 0; i < items.length; i += this.maxConcurrent) {
      const batch = items.slice(i, i + this.maxConcurrent);

      // Process current batch in parallel
      const batchResults = await Promise.all(
        batch.map(async (item) => {
          try {
            return await processFn(item);
          } catch (error) {
            console.error(`Error processing item:`, error);
            throw error;
          }
        }),
      );

      results.push(...batchResults);
    }

    return results;
  }

  /**
   * Process items with controlled concurrency and error handling
   * Failed items are skipped and logged, but don't stop the entire batch
   * @param items Array of items to process
   * @param processFn Function to process each item
   * @returns Array of successful results (may be shorter than input)
   */
  async processBatchWithErrorHandling<T, R>(
    items: T[],
    processFn: (item: T) => Promise<R>,
  ): Promise<R[]> {
    const results: R[] = [];

    for (let i = 0; i < items.length; i += this.maxConcurrent) {
      const batch = items.slice(i, i + this.maxConcurrent);

      // Process current batch in parallel with error handling
      const batchResults = await Promise.allSettled(
        batch.map(async (item) => {
          try {
            return await processFn(item);
          } catch (error) {
            console.error(`Error processing item:`, error);
            throw error;
          }
        }),
      );

      // Extract successful results
      for (const result of batchResults) {
        if (result.status === "fulfilled") {
          results.push(result.value);
        }
      }
    }

    return results;
  }

  /**
   * Process items sequentially (one at a time)
   * Useful when order matters or when you need to avoid overwhelming services
   * @param items Array of items to process
   * @param processFn Function to process each item
   * @returns Array of results
   */
  async processSequentially<T, R>(items: T[], processFn: (item: T) => Promise<R>): Promise<R[]> {
    const results: R[] = [];

    for (const item of items) {
      try {
        const result = await processFn(item);
        results.push(result);
      } catch (error) {
        console.error(`Error processing item sequentially:`, error);
        throw error;
      }
    }

    return results;
  }

  /**
   * Process items with a delay between each batch
   * Useful for rate-limited APIs
   * @param items Array of items to process
   * @param processFn Function to process each item
   * @param delayMs Delay in milliseconds between batches
   * @returns Array of results
   */
  async processBatchWithDelay<T, R>(
    items: T[],
    processFn: (item: T) => Promise<R>,
    delayMs: number = 1000,
  ): Promise<R[]> {
    const results: R[] = [];

    for (let i = 0; i < items.length; i += this.maxConcurrent) {
      const batch = items.slice(i, i + this.maxConcurrent);

      // Process current batch in parallel
      const batchResults = await Promise.all(
        batch.map(async (item) => {
          try {
            return await processFn(item);
          } catch (error) {
            console.error(`Error processing item:`, error);
            throw error;
          }
        }),
      );

      results.push(...batchResults);

      // Add delay between batches (except for the last batch)
      if (i + this.maxConcurrent < items.length) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }

    return results;
  }

  /**
   * Get the current concurrency limit
   * @returns Maximum concurrent operations
   */
  getMaxConcurrent(): number {
    return this.maxConcurrent;
  }

  /**
   * Update the concurrency limit
   * @param maxConcurrent New maximum concurrent operations
   */
  setMaxConcurrent(maxConcurrent: number): void {
    this.maxConcurrent = Math.max(1, maxConcurrent);
  }
}
