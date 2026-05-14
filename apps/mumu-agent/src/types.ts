import type { IDENTITY_SETTING_KEYS } from "./constants.js";

// Subset of the JSON returned by `MuMuManager info`.
export interface MuMuVmInfo {
  index: string;
  name: string;
  is_main: boolean;
  is_process_started: boolean;
  is_android_started: boolean;
  error_code: number;
  player_state?: string;
  adb_host_ip?: string;
  adb_port?: number;
  pid?: number;
  headless_pid?: number;
  launch_err_code?: number;
  launch_err_msg?: string;
}

// `info --vmindex all` returns an object keyed by index string.
export type MuMuInfoMap = Record<string, MuMuVmInfo>;

export type IdentitySettingKey = (typeof IDENTITY_SETTING_KEYS)[number];

// The device-identity values copied from a source VM onto a clone.
export type DeviceIdentity = Record<IdentitySettingKey, string>;

export interface CloneEmulatorOptions {
  // ADB port of the source VM (e.g. 16416) — resolved to a vmindex locally.
  sourceAdbPort: number;
  // Launch the clone and wait for Android boot once identity is applied.
  launch?: boolean;
  // Rename the clone to this once identity is applied (e.g. the bot name).
  name?: string;
}

export interface CloneEmulatorResult {
  sourceIndex: string;
  cloneIndex: string;
  identity: DeviceIdentity;
  launched: boolean;
  // Populated once the clone has an ADB endpoint — i.e. after it has launched.
  // Undefined for a clone left stopped.
  adbHostIp?: string;
  adbPort?: number;
}
