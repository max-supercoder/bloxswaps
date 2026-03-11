import { Injectable, Logger, type OnModuleDestroy } from "@nestjs/common";
import { NotificationService } from "../notification/notification.service";
import { QuantityCalculatorService } from "./quantity-calculator.service";

/**
 * Automated Sync Service
 *
 * Periodically validates and corrects quantity discrepancies in the database.
 * Ensures the system maintains consistency even if manual interventions are needed.
 *
 * NOTE: Does NOT auto-start in OnModuleInit. The start will be triggered
 * from the WebSocket module after setup is complete.
 */
@Injectable()
export class AutomatedSyncService implements OnModuleDestroy {
  private readonly logger = new Logger(AutomatedSyncService.name);
  private isRunning = false;
  private intervalId: NodeJS.Timeout | null = null;

  constructor(
    private readonly quantityCalculator: QuantityCalculatorService,
    private readonly notificationService: NotificationService,
  ) {}

  onModuleDestroy() {
    this.stop();
  }

  /**
   * Start the automated sync process
   * @param intervalMinutes How often to run the sync (in minutes)
   */
  start(intervalMinutes = 30) {
    if (this.isRunning) {
      this.logger.log("Automated sync is already running");
      return;
    }

    this.logger.log(
      `Starting automated quantity sync every ${intervalMinutes} minutes`,
    );

    // Run immediately on start
    this.runSync();

    // Set up periodic execution
    this.intervalId = setInterval(
      () => {
        this.runSync();
      },
      intervalMinutes * 60 * 1000,
    );

    this.isRunning = true;
  }

  /**
   * Stop the automated sync process
   */
  stop() {
    if (!this.isRunning) {
      this.logger.log("Automated sync is not running");
      return;
    }

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    this.isRunning = false;
    this.logger.log("Automated sync stopped");
  }

  /**
   * Run a single sync cycle
   */
  async runSync() {
    try {
      this.logger.log("[AutoSync] Starting automated quantity validation...");

      // First check for discrepancies
      const discrepancies =
        await this.quantityCalculator.getQuantityDiscrepancies();

      if (discrepancies.length === 0) {
        this.logger.log(
          "[AutoSync] No quantity discrepancies found - system is consistent",
        );
        return;
      }

      this.logger.log(
        `[AutoSync] Found ${discrepancies.length} quantity discrepancies. Correcting...`,
      );
      this.notificationService.sendDiscordNotification(
        `[AutoSync] Found ${discrepancies.length} quantity discrepancies. Correcting...`,
      );

      // Log the discrepancies for monitoring
      discrepancies.forEach((item) => {
        this.logger.log(`[AutoSync] ${item.itemName}:`);
        this.logger.log(
          `  Total: ${item.storedTotal} -> ${item.calculatedTotal} (${item.totalDiff > 0 ? "+" : ""}${item.totalDiff})`,
        );
        this.logger.log(
          `  Available: ${item.storedAvailable} -> ${item.calculatedAvailable} (${item.availableDiff > 0 ? "+" : ""}${item.availableDiff})`,
        );
      });

      // Correct all discrepancies
      const result = await this.quantityCalculator.updateAllItemQuantities();

      if (result.success) {
        this.logger.log(
          `[AutoSync] Successfully corrected ${discrepancies.length} discrepancies`,
        );
      } else {
        this.logger.error(
          `[AutoSync] Failed to correct discrepancies: ${result.error}`,
        );
      }
    } catch (error) {
      this.logger.error("[AutoSync] Error during automated sync:", error);
    }
  }

  /**
   * Get the current status of the automated sync
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      intervalId: this.intervalId !== null,
      nextRunEstimate: this.intervalId
        ? "Running periodically"
        : "Not scheduled",
    };
  }

  /**
   * Run a manual sync (without affecting the automated schedule)
   */
  async runManualSync() {
    this.logger.log("[AutoSync] Manual sync requested");
    await this.runSync();
  }
}
