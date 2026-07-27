// One sentence per fleet read state, shared by every screen that reads the fleet snapshot so an
// operator never sees two wordings for one condition
export const FLEET_LOADING_MESSAGE = "Reading the fleet snapshot";

// useFleet polls on FLEET_POLL_INTERVAL_MS, so a reload is never the recovery step
export const FLEET_ERROR_MESSAGE =
  "We could not read the fleet snapshot. The console keeps retrying in the background.";

// The snapshot came back and every bot is dark — not the same condition as a failed read
export const FLEET_EMPTY_MESSAGE = "No bot has reported in the last 90 seconds";
