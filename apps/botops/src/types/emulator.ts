import type { Bot, BotIdentity } from "@bloxswaps/database";
import type {
  EMULATOR_ADB_MODES,
  PROVISION_ACTIONS,
  PROVISION_JOB_STATES,
  PROVISION_STEPS,
} from "@botops/src/constants/emulators";

/**
 * MuMu randomises a clone's device identity, and the executor keys off it. A provisioned clone is
 * stamped with the fingerprint of the account that will live on it — the host's Template is only
 * what a clone is cut from, and what an inventory read still measures an untouched instance against.
 */
export interface EmulatorFingerprint {
  // Null where MuMu holds no value for the key — a blank must never read as a match
  brand: string | null;
  model: string | null;
  miit: string | null;
  imei: string | null;
}

export interface EmulatorTemplate extends EmulatorFingerprint {
  index: EmulatorInstance["index"];
}

/**
 * What Android itself reported, as opposed to the config MuMu holds. Only two of the four fields
 * exist as properties (ro.product.brand, ro.product.model), and MuMu writes all four in one pass —
 * so these two are both all a runtime check can see and enough to prove the write took.
 */
export type EmulatorRuntimeFingerprint = Pick<
  EmulatorFingerprint,
  "brand" | "miit"
>;

// "unknown" covers an instance whose config carries no adb setting at all
export type EmulatorAdbMode = (typeof EMULATOR_ADB_MODES)[number] | "unknown";

export interface EmulatorInstance {
  index: number;
  // The emulator's own name — the digits of Bot["name"], not the bot name itself
  name: string;
  // 16384 + 32*index. This is what the DB holds as a bot's adb port; MuMu's live port drifts off it.
  stablePort: NonNullable<Bot["adbPort"]>;
  running: boolean;
  adbMode: EmulatorAdbMode;
  // Null while the instance is not running — there is no listener to report a port
  livePort: NonNullable<Bot["adbPort"]> | null;
  fingerprint: EmulatorFingerprint;
  // The host's verdict against the device of the account occupying this index: true is wearing it,
  // false is drifted off it. Null where no account has claimed the index — a parked clone or the
  // Template wears whatever MuMu randomised for it, which is idle rather than wrong.
  fingerprintOk: boolean | null;
}

export interface EmulatorInventory {
  // Epoch millis, like every other reading in the console
  readAt: number;
  hostname: string;
  mumuDir: string;
  maxIndex: number;
  // Null when every index up to maxIndex is taken — the host cannot hold another clone
  nextFreeIndex: EmulatorInstance["index"] | null;
  template: EmulatorTemplate;
  instances: EmulatorInstance[];
}

export interface HostDisk {
  drive: string;
  freeGb: number;
  totalGb: number;
}

// Null on a host with no nvidia-smi, so headroom has to survive having no VRAM reading at all
export interface HostGpu {
  name: string;
  vramUsedMb: number;
  vramTotalMb: number;
  utilisation: number;
}

export interface HostMetrics {
  // Epoch millis, like every other reading in the console
  readAt: number;
  hostname: string;
  // Null when Windows returned no sample for the interval
  cpuPercent: number | null;
  memoryTotalMb: number;
  memoryFreeMb: number;
  bootedAt: number;
  disks: HostDisk[];
  gpu: HostGpu | null;
  adbRemapRanAt: number | null;
  runningEmulators: number;
}

// One reading of the three resources, as a percentage, for the rolling graphs. Null where the host
// reports nothing for that resource - a gap in the line, never a zero.
export interface HostSample {
  readAt: HostMetrics["readAt"];
  cpu: number | null;
  memory: number;
  vram: number | null;
}

export type ProvisionAction = (typeof PROVISION_ACTIONS)[number];
export type ProvisionJobState = (typeof PROVISION_JOB_STATES)[number];
export type ProvisionStep = (typeof PROVISION_STEPS)[number];

export interface ProvisionResult {
  index: EmulatorInstance["index"];
  name: EmulatorInstance["name"];
  stablePort: EmulatorInstance["stablePort"];
  // The config MuMu holds — the account's own device, as written into this clone. On a mismatch it
  // still reads that way, so only runtimeFingerprint can say what the emulator actually came up as.
  fingerprint: EmulatorFingerprint;
  runtimeFingerprint: EmulatorRuntimeFingerprint | null;
  // Null on a rename, which never boots the guest: nothing below was ever checked
  fingerprintOk: boolean | null;
  androidId: BotIdentity["androidId"] | null;
  adbOk: boolean | null;
  // Why this one instance failed, while the rest of the batch carried on
  error: string | null;
}

export interface ProvisionJob {
  jobId: string;
  // Null for a job the host has never heard of: it answers with a state and nothing else
  action: ProvisionAction | null;
  state: ProvisionJobState;
  // Null before the job enters its first step
  step: ProvisionStep | null;
  message: string;
  startedAt: number | null;
  // Null while the job is still running
  finishedAt: number | null;
  // The Template this job cloned from — the expected half of expected-vs-actual
  template: EmulatorFingerprint | null;
  results: ProvisionResult[];
}

// Provisioning outlives any request, so a start hands back the id the job is followed by
export interface ProvisionJobHandle {
  jobId: ProvisionJob["jobId"];
}

/**
 * The device identity of the account that will live on one clone. It belongs to the account, not to
 * the host: two accounts wearing one device is what this whole scheme exists to prevent, so it is
 * read from the account's bot_identity row and never typed in.
 */
export type ProvisionIdentity = Pick<
  BotIdentity,
  | "botId"
  | "androidId"
  | "phoneBrand"
  | "phoneModel"
  | "phoneMiit"
  | "phoneImei"
>;

// One clone: the account it is cut for, and the name its instance takes on the host
export interface ProvisionInstance {
  botId: ProvisionIdentity["botId"];
  name: EmulatorInstance["name"];
}

export interface ProvisionRequest {
  ip: Bot["ip"];
  // Each one's identity is read from bot_identity on the way through — the browser sends the account
  instances: ProvisionInstance[];
  // The instance to clone from. The Template is index 1 on all three hosts.
  template?: EmulatorInstance["index"];
}

export interface RenameRequest {
  ip: Bot["ip"];
  index: EmulatorInstance["index"];
  name: EmulatorInstance["name"];
}

export interface DeleteRequest {
  ip: Bot["ip"];
  index: EmulatorInstance["index"];
  // The name the operator typed back, re-checked against the live instance list on the host: an
  // index read minutes ago can name a different emulator by the time the delete lands
  name: EmulatorInstance["name"];
}

// What adb answered from the bot host, never what the console inferred from the roster
export interface EmulatorAdbProbe {
  reachable: boolean;
  // Always populated: the line behind the verdict, or why the question could not be asked at all
  detail: string;
}

// A bot whose adb port was cleared so another bot could take the emulator it named
export interface DisplacedBot {
  id: Bot["id"];
  name: Bot["name"];
}

export interface BotWiring {
  botId: Bot["id"];
  ip: Bot["ip"];
  adbPort: NonNullable<Bot["adbPort"]>;
  probe: EmulatorAdbProbe;
  // Empty unless this wiring took the port off someone — the console warns on what is in here
  displaced: DisplacedBot[];
}
