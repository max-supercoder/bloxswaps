// Shared by every screen, so an operator never sees two wordings for one condition
export const FLEET_LOADING_MESSAGE = "Reading the fleet snapshot";

// useFleet polls on FLEET_POLL_INTERVAL_MS, so a reload is never the recovery step
export const FLEET_ERROR_MESSAGE =
  "We could not read the fleet snapshot. The console keeps retrying in the background.";

// The roster itself is empty — no bot rows in Postgres, which is not a bot service that went quiet
export const FLEET_EMPTY_MESSAGE = "No bot is on the roster";
