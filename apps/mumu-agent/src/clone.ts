import { IDENTITY_SETTING_KEYS } from "./constants.js";
import type { MuMuManager } from "./manager.js";
import type {
  CloneEmulatorOptions,
  CloneEmulatorResult,
  DeviceIdentity,
} from "./types.js";

// How long to wait for a freshly launched clone to reach start_finished.
const BOOT_WAIT_TIMEOUT_MS = 120_000;
const BOOT_POLL_INTERVAL_MS = 3_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Clone the emulator behind `sourceAdbPort` and re-apply its device identity
 * (brand, model, network-access-model, IMEI) onto the clone. MuMu randomizes
 * all of these on clone, which would otherwise invalidate the Delta key that
 * travels with the copied data disk.
 *
 * Clones must be serialized per host — the new index is found by diffing the
 * player list before and after, so a concurrent clone is detected and rejected.
 */
export async function cloneEmulator(
  manager: MuMuManager,
  options: CloneEmulatorOptions,
): Promise<CloneEmulatorResult> {
  const { sourceAdbPort, launch = false, name } = options;

  const sourceIndex = await resolveIndexByAdbPort(manager, sourceAdbPort);
  const identity = await readIdentity(manager, sourceIndex);

  const before = new Set(Object.keys(await manager.getAllInfo()));
  await manager.clone(sourceIndex);
  const after = Object.keys(await manager.getAllInfo());

  const created = after.filter((index) => !before.has(index));
  if (created.length === 0)
    throw new Error(`clone of VM ${sourceIndex} produced no new VM`);
  if (created.length > 1)
    throw new Error(
      `expected one new VM after cloning ${sourceIndex}, found ${created.length} (${created.join(", ")}) — concurrent clone?`,
    );
  const cloneIndex = created[0];

  await manager.setSettings(cloneIndex, identity);
  if (name) await manager.rename(cloneIndex, name);

  let launched = false;
  if (launch) {
    await manager.control(cloneIndex, "launch");
    await waitForBoot(manager, cloneIndex);
    launched = true;
  }

  // A stopped clone has no ADB endpoint yet — these stay undefined until launch.
  const finalInfo = await manager.getInfo(cloneIndex);

  return {
    sourceIndex,
    cloneIndex,
    identity,
    launched,
    adbHostIp: finalInfo.adb_host_ip,
    adbPort: finalInfo.adb_port,
  };
}

async function resolveIndexByAdbPort(
  manager: MuMuManager,
  adbPort: number,
): Promise<string> {
  const info = await manager.getAllInfo();
  for (const index of Object.keys(info)) {
    if (info[index].adb_port === adbPort) return info[index].index;
  }
  throw new Error(`no MuMu VM found with adb_port ${adbPort}`);
}

async function readIdentity(
  manager: MuMuManager,
  vmIndex: string,
): Promise<DeviceIdentity> {
  const settings = await manager.getSettings(vmIndex, IDENTITY_SETTING_KEYS);
  const identity = {} as DeviceIdentity;
  for (const key of IDENTITY_SETTING_KEYS) {
    const value = settings[key];
    if (value === undefined)
      throw new Error(`source VM ${vmIndex} is missing setting "${key}"`);
    identity[key] = value;
  }
  return identity;
}

async function waitForBoot(
  manager: MuMuManager,
  vmIndex: string,
): Promise<void> {
  const deadline = Date.now() + BOOT_WAIT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await sleep(BOOT_POLL_INTERVAL_MS);
    const info = await manager.getInfo(vmIndex);
    if (info.player_state === "start_finished") return;
  }
  throw new Error(
    `clone VM ${vmIndex} did not finish booting within ${BOOT_WAIT_TIMEOUT_MS / 1000}s`,
  );
}
