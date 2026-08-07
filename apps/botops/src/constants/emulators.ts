// MuMu's own adb exposure setting, read off each instance's customer_config.json. Only
// remote_connect is reachable from the bot host — the other two are an emulator no bot can drive.
export const EMULATOR_ADB_MODES = [
  "local_connect",
  "remote_connect",
  "close_connect",
] as const;

export const PROVISION_ACTIONS = ["provision", "rename"] as const;

// `fingerprint-mismatch` leaves the instance shut down on purpose — it is never a ready emulator
export const PROVISION_JOB_STATES = [
  "running",
  "ready",
  "fingerprint-mismatch",
  "error",
] as const;

// In the order a provision walks them. A rename has no step of its own, so its step reads as none.
export const PROVISION_STEPS = [
  "cloning",
  "fingerprinting",
  "booting",
  "configuring",
  "verifying",
] as const;

// The two fingerprint fields Android exposes as properties (ro.product.brand, ro.product.model).
// There is no property behind model or imei, so a runtime check can only ever compare these.
export const RUNTIME_FINGERPRINT_FIELDS = ["brand", "miit"] as const;

// Matches MAX_INSTANCE_INDEX in mumu-common.ps1, which sizes the host's adb firewall rule. MuMu has
// no ceiling of its own — what actually limits a host is its CPU, RAM and VRAM, which the host panel
// shows. This only rejects an index no host could have.
export const MAX_INSTANCE_INDEX = 127;

// A clone takes minutes and the whole batch runs under one scheduled task
export const MAX_PROVISION_NAMES = 8;

// Every poll is an SSH round trip to the emulator host, so it is paced like the lobby read
export const EMULATOR_JOB_POLL_INTERVAL_MS = 10_000;

// Every sample is an SSH round trip, so this is the floor a rolling graph can be fed at
export const HOST_METRICS_POLL_INTERVAL_MS = 15_000;

// Roughly 15 minutes of history at the poll interval above. The graph starts empty and fills as
// samples land - there is nowhere to read a host's past from, so it can only be accumulated live.
export const HOST_METRICS_HISTORY_LENGTH = 60;

// The name reaches PowerShell down an ssh command line, so nothing a shell would read is allowed
export const EMULATOR_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;
// android_id is 16 hex digits, shared by every emulator on a host
export const ANDROID_ID_PATTERN = /^[0-9a-f]{16}$/;
// The host mints it with [guid]::NewGuid(), but it is only ever echoed back down an ssh argument,
// so what has to hold is that it carries nothing a shell would read — not that it is a guid
export const JOB_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

// Loose pre-check for the create-bot dialog — the route is authoritative
// (z.string().ip({ version: "v4" })); this only stops a misspelled ip leaving the dialog
export const HOST_IP_PATTERN =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
