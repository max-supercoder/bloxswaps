import { sendDiscordNotification } from "../../bot-management/utils/notify.js";
import { quantityCalculator } from "./quantity-calculator.js";

/**
 * Automated Sync Service
 *
 * Periodically validates and corrects quantity discrepancies in the database.
 * Ensures the system maintains consistency even if manual interventions are needed.
 */
export const automatedSync = {
  isRunning: false,
  intervalId: null as NodeJS.Timeout | null,

  /**
   * Start the automated sync process
   * @param intervalMinutes How often to run the sync (in minutes)
   */
  start: (intervalMinutes = 30) => {
    if (automatedSync.isRunning) {
      console.log("Automated sync is already running");
      return;
    }

    console.log(`Starting automated quantity sync every ${intervalMinutes} minutes`);

    // Run immediately on start
    automatedSync.runSync();

    // Set up periodic execution
    automatedSync.intervalId = setInterval(
      () => {
        automatedSync.runSync();
      },
      intervalMinutes * 60 * 1000,
    );

    automatedSync.isRunning = true;
  },

  /**
   * Stop the automated sync process
   */
  stop: () => {
    if (!automatedSync.isRunning) {
      console.log("Automated sync is not running");
      return;
    }

    if (automatedSync.intervalId) {
      clearInterval(automatedSync.intervalId);
      automatedSync.intervalId = null;
    }

    automatedSync.isRunning = false;
    console.log("Automated sync stopped");
  },

  /**
   * Run a single sync cycle
   */
  runSync: async () => {
    try {
      console.log("[AutoSync] Starting automated quantity validation...");

      // First check for discrepancies
      const discrepancies = await quantityCalculator.getQuantityDiscrepancies();

      if (discrepancies.length === 0) {
        console.log("[AutoSync] No quantity discrepancies found - system is consistent");
        return;
      }

      console.log(`[AutoSync] Found ${discrepancies.length} quantity discrepancies. Correcting...`);
      sendDiscordNotification(
        `⭕ [AutoSync] Found ${discrepancies.length} quantity discrepancies. Correcting...`,
      );

      // Log the discrepancies for monitoring
      discrepancies.forEach((item) => {
        console.log(`[AutoSync] ${item.itemName}:`);
        console.log(
          `  Total: ${item.storedTotal} → ${item.calculatedTotal} (${item.totalDiff > 0 ? "+" : ""}${item.totalDiff})`,
        );
        console.log(
          `  Available: ${item.storedAvailable} → ${item.calculatedAvailable} (${item.availableDiff > 0 ? "+" : ""}${item.availableDiff})`,
        );
      });

      // Correct all discrepancies
      const result = await quantityCalculator.updateAllItemQuantities();

      if (result.success) {
        console.log(`[AutoSync] Successfully corrected ${discrepancies.length} discrepancies`);
      } else {
        console.error(`[AutoSync] Failed to correct discrepancies: ${result.error}`);
      }
    } catch (error) {
      console.error("[AutoSync] Error during automated sync:", error);
    }
  },

  /**
   * Get the current status of the automated sync
   */
  getStatus: () => {
    return {
      isRunning: automatedSync.isRunning,
      intervalId: automatedSync.intervalId !== null,
      nextRunEstimate: automatedSync.intervalId ? "Running periodically" : "Not scheduled",
    };
  },

  /**
   * Run a manual sync (without affecting the automated schedule)
   */
  runManualSync: async () => {
    console.log("[AutoSync] Manual sync requested");
    await automatedSync.runSync();
  },
};
