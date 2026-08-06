import { describe, expect, it } from "vitest";
import {
  validateEmulatorInventory,
  validateProvisionStatus,
} from "./emulator.schema";

// Verbatim stdout of `provision-emulator.ps1 -Action Status` for a job the host never heard of.
const UNKNOWN_JOB = `{"jobId":"11111111-2222-3333-4444-555555555555","action":null,"state":"error","step":null,"message":"No status on this host for job 11111111-2222-3333-4444-555555555555","template":null,"results":[]}`;

// The shape provision-task.ps1 writes on the fingerprint-mismatch path.
const MISMATCH_JOB = {
  jobId: "11111111-2222-3333-4444-555555555555",
  action: "provision",
  state: "fingerprint-mismatch",
  step: "verifying",
  message:
    "Left shut down: index 16 (971) expected samsung/SM-S9110, got Xiaomi/M2101",
  startedAt: "2026-08-05T10:00:00.0000000Z",
  finishedAt: "2026-08-05T10:14:00.0000000Z",
  template: {
    brand: "samsung",
    model: "Galaxy S23",
    miit: "SM-S9110",
    imei: "868597053498180",
  },
  results: {
    index: 16,
    name: "971",
    stablePort: 16896,
    fingerprint: {
      brand: "samsung",
      model: "Galaxy S23",
      miit: "SM-S9110",
      imei: "868597053498180",
    },
    runtimeFingerprint: { brand: "Xiaomi", miit: "M2101" },
    fingerprintMatchesTemplate: false,
    androidId: "b67cd298ea0c4649",
    adbOk: true,
    error: null,
  },
};

// A MuMu build with no device_thumbnail and an instance with no phone_* keys.
const SPARSE_INVENTORY = {
  readAt: "2026-08-05T10:00:00.0000000Z",
  hostname: "BOTS3BLOXSWAPSC",
  mumuDir: "D:\\Mumu\\nx_main",
  maxIndex: 31,
  nextFreeIndex: 23,
  template: {
    index: 1,
    brand: "samsung",
    model: "Galaxy Z Flip4",
    miit: "SM-F721N",
    imei: "864015047553691",
  },
  instances: {
    index: 0,
    name: "boxswap970",
    stablePort: 16384,
    running: false,
    adbMode: null,
    livePort: null,
    fingerprint: { brand: null, model: null, miit: null, imei: null },
    fingerprintMatchesTemplate: false,
  },
};

describe("emulator host wire contract", () => {
  it("reads a status for a job the host never heard of", () => {
    const status = validateProvisionStatus(JSON.parse(UNKNOWN_JOB));
    expect(status.state).toBe("error");
    expect(status.action).toBeNull();
    expect(status.startedAt).toBeUndefined();
    expect(status.results).toEqual([]);
  });

  it("keeps the evidence a fingerprint mismatch is reported with", () => {
    const status = validateProvisionStatus(MISMATCH_JOB);
    expect(status.template?.miit).toBe("SM-S9110");
    expect(status.results).toHaveLength(1);
    expect(status.results[0].runtimeFingerprint).toEqual({
      brand: "Xiaomi",
      miit: "M2101",
    });
  });

  it("reads an inventory whose adb mode and fingerprint are absent", () => {
    const inventory = validateEmulatorInventory(SPARSE_INVENTORY);
    expect(inventory.instances).toHaveLength(1);
    expect(inventory.instances[0].adbMode).toBeNull();
    expect(inventory.instances[0].fingerprint.brand).toBeNull();
  });
});
