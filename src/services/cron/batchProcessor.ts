/**
 * Batch processor utility for handling large datasets in configurable batches
 * Provides rate limiting and error handling for bulk operations
 */
export class BatchProcessor {
  private batchSize: number;
  private delayBetweenBatches: number;

  constructor(batchSize: number = 50, delayBetweenBatches: number = 1000) {
    this.batchSize = batchSize;
    this.delayBetweenBatches = delayBetweenBatches;
  }

  /**
   * Processes items in batches with optional delay between batches
   */
  async processBatches<T>(
    items: T[],
    processBatch: (batch: T[]) => Promise<void>
  ): Promise<void> {
    if (!items || items.length === 0) {
      return;
    }

    const totalBatches = Math.ceil(items.length / this.batchSize);
    console.log(`Processing ${items.length} items in ${totalBatches} batches of ${this.batchSize}`);

    for (let i = 0; i < items.length; i += this.batchSize) {
      const batch = items.slice(i, i + this.batchSize);
      const batchNumber = Math.floor(i / this.batchSize) + 1;

      try {
        console.log(`Processing batch ${batchNumber}/${totalBatches} (${batch.length} items)`);
        await processBatch(batch);

        // Add delay between batches to respect rate limits (except for last batch)
        if (i + this.batchSize < items.length && this.delayBetweenBatches > 0) {
          await this.sleep(this.delayBetweenBatches);
        }
      } catch (error) {
        console.error(`Error processing batch ${batchNumber}/${totalBatches}:`, error);
        throw error; // Re-throw to allow higher-level error handling
      }
    }

    console.log(`Completed processing all ${totalBatches} batches`);
  }

  /**
   * Utility method for sleeping/delaying execution
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Updates batch configuration
   */
  configure(batchSize: number, delayBetweenBatches: number): void {
    this.batchSize = batchSize;
    this.delayBetweenBatches = delayBetweenBatches;
  }

  /**
   * Gets current configuration
   */
  getConfiguration(): { batchSize: number; delayBetweenBatches: number } {
    return {
      batchSize: this.batchSize,
      delayBetweenBatches: this.delayBetweenBatches
    };
  }
}