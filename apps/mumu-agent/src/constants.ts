import { join } from "node:path";

// Default MuMu Player install directory — identical across every VPS.
export const DEFAULT_MUMU_PATH = join(
  "C:",
  "Program Files",
  "Netease",
  "MuMuPlayer",
  "nx_main",
);

export const MUMU_MANAGER_EXE = "MuMuManager.exe";

// Default timeout for a MuMuManager invocation (ms).
export const CMD_TIMEOUT_MS = 30_000;

// Cloning copies a multi-GB data disk — it needs a far longer ceiling.
export const CLONE_TIMEOUT_MS = 5 * 60_000;

// Device-identity setting keys. MuMu randomizes all of these on clone, which
// invalidates the Delta key that travels with the copied data disk — so they
// must be read off the source and written back onto the clone.
export const IDENTITY_SETTING_KEYS = [
  "phone_brand",
  "phone_model",
  "phone_miit",
  "phone_imei",
] as const;
