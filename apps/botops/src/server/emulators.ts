import type { Bot } from "@bloxswaps/database";
import {
  EMULATOR_ADB_MODES,
  MAX_PROVISION_NAMES,
  PROVISION_ACTIONS,
  PROVISION_JOB_STATES,
  PROVISION_STEPS,
} from "@botops/src/constants/emulators";
import type {
  BotCommandAck,
  BotCommandName,
} from "@botops/src/types/bot-command";
import type {
  BotWiring,
  DeleteRequest,
  EmulatorAdbProbe,
  EmulatorFingerprint,
  EmulatorInventory,
  HostMetrics,
  ProvisionJob,
  ProvisionJobHandle,
  ProvisionRequest,
  ProvisionResult,
  RenameRequest,
} from "@botops/src/types/emulator";
import { z } from "zod";
import {
  adbPortSchema,
  botIdSchema,
  emulatorNameSchema,
  hostIpSchema,
  instanceIndexSchema,
  jobIdSchema,
  sendCommand,
} from "./bot-gateway";
import { readProvisionIdentities } from "./bot-identity";
import { RouteError } from "./errors";

// A scalar body (the ip on a query string) has no path, and "  Expected string" reads as a bug
const issueText = (error: z.ZodError) =>
  error.issues
    .map((issue) =>
      [issue.path.join("."), issue.message].filter(Boolean).join(" "),
    )
    .join("; ");

const parseRequest = <T>(
  schema: z.ZodType<T>,
  value: unknown,
  what: string,
) => {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new RouteError(`Not ${what}: ${issueText(result.error)}`, 400);
  }
  return result.data;
};

const provisionRequestSchema = z.object({
  ip: hostIpSchema,
  instances: z
    .array(z.object({ botId: botIdSchema, name: emulatorNameSchema }))
    .min(1)
    .max(MAX_PROVISION_NAMES)
    // Two clones under one name is a batch the operator can no longer tell apart afterwards
    .refine(
      (instances) =>
        new Set(instances.map(({ name }) => name)).size === instances.length,
      "must each have their own name",
    )
    // And two clones for one account is that account's device worn by two emulators at once
    .refine(
      (instances) =>
        new Set(instances.map(({ botId }) => botId)).size === instances.length,
      "must each be for a different bot",
    ),
  template: instanceIndexSchema.optional(),
});

// One instance and a name: the new one for a rename, the operator's confirmation for a delete
const instanceRequestSchema = z.object({
  ip: hostIpSchema,
  index: instanceIndexSchema,
  name: emulatorNameSchema,
});

const wiringRequestSchema = z.object({
  ip: hostIpSchema,
  adbPort: adbPortSchema,
});

export const parseHostIp = (value: string | null): Bot["ip"] =>
  parseRequest(hostIpSchema, value, "an emulator host ip");

export const parseJobId = (value: string): ProvisionJob["jobId"] =>
  parseRequest(jobIdSchema, value, "a provisioning job id");

export const parseProvisionRequest = (body: unknown): ProvisionRequest =>
  parseRequest(provisionRequestSchema, body, "a provisioning request");

export const parseRenameRequest = (body: unknown): RenameRequest =>
  parseRequest(instanceRequestSchema, body, "a rename request");

export const parseDeleteRequest = (body: unknown): DeleteRequest =>
  parseRequest(instanceRequestSchema, body, "a delete request");

export const parseWiringRequest = (
  body: unknown,
): Pick<BotWiring, "ip" | "adbPort"> =>
  parseRequest(wiringRequestSchema, body, "a wiring change");

/**
 * The host scripts are PowerShell, so a value MuMu never held is absent from their JSON rather than
 * null. Everything that can legitimately go missing is read as nullish and normalised below — a
 * strict schema would fail a whole inventory over one instance that has never been given a setting.
 */
const fingerprintWireSchema = z.object({
  brand: z.string().nullish(),
  model: z.string().nullish(),
  miit: z.string().nullish(),
  imei: z.string().nullish(),
});

const timestampSchema = z.union([z.string(), z.number()]);

const instanceWireSchema = z.object({
  index: z.number().int(),
  name: z.string(),
  stablePort: z.number().int(),
  running: z.boolean(),
  adbMode: z.string().nullish(),
  livePort: z.number().int().nullish(),
  fingerprint: fingerprintWireSchema.nullish(),
  // Null on an index no account has claimed — a parked clone has nothing to be wrong against
  fingerprintOk: z.boolean().nullish(),
});

const inventoryWireSchema = z.object({
  readAt: timestampSchema,
  hostname: z.string(),
  mumuDir: z.string(),
  maxIndex: z.number().int(),
  nextFreeIndex: z.number().int().nullish(),
  template: fingerprintWireSchema.extend({ index: z.number().int() }),
  instances: z.array(instanceWireSchema),
});

const hostDiskWireSchema = z.object({
  drive: z.string(),
  freeGb: z.number(),
  totalGb: z.number(),
});

const hostGpuWireSchema = z.object({
  name: z.string(),
  vramUsedMb: z.number().int(),
  vramTotalMb: z.number().int(),
  utilisation: z.number().int(),
});

const hostMetricsWireSchema = z.object({
  readAt: timestampSchema,
  hostname: z.string(),
  cpuPercent: z.number().nullish(),
  memoryTotalMb: z.number().int(),
  memoryFreeMb: z.number().int(),
  bootedAt: timestampSchema,
  disks: z.array(hostDiskWireSchema).nullish(),
  gpu: hostGpuWireSchema.nullish(),
  adbRemapRanAt: timestampSchema.nullish(),
  // Only the count is used here; the per-emulator detail is the inventory's job, not this one's
  emulators: z.array(z.unknown()).nullish(),
});

const runtimeFingerprintWireSchema = z.object({
  brand: z.string().nullish(),
  miit: z.string().nullish(),
});

const resultWireSchema = z.object({
  index: z.number().int(),
  name: z.string(),
  stablePort: z.number().int(),
  fingerprint: fingerprintWireSchema.nullish(),
  runtimeFingerprint: runtimeFingerprintWireSchema.nullish(),
  fingerprintOk: z.boolean().nullish(),
  androidId: z.string().nullish(),
  adbOk: z.boolean().nullish(),
  error: z.string().nullish(),
});

// A job the host has never heard of answers with a state and a sentence, and nothing else — which
// is the honest answer to polling a stale id, so nothing but the state itself may be required here.
const jobWireSchema = z.object({
  jobId: z.string(),
  action: z.string().nullish(),
  state: z.string(),
  step: z.string().nullish(),
  message: z.string().nullish(),
  startedAt: timestampSchema.nullish(),
  finishedAt: timestampSchema.nullish(),
  template: fingerprintWireSchema.nullish(),
  results: z.array(resultWireSchema).nullish(),
});

const jobHandleSchema = z.object({ jobId: jobIdSchema });

const probeWireSchema = z.object({
  reachable: z.boolean(),
  detail: z.string().nullish(),
});

const readFingerprint = (
  wire: z.infer<typeof fingerprintWireSchema> | null | undefined,
): EmulatorFingerprint => ({
  brand: wire?.brand ?? null,
  model: wire?.model ?? null,
  miit: wire?.miit ?? null,
  imei: wire?.imei ?? null,
});

const matchMember = <T extends string>(
  allowed: readonly T[],
  raw: string | null | undefined,
): T | null => allowed.find((member) => member === raw?.toLowerCase()) ?? null;

// The host scripts write ISO-8601; every reading in the console is epoch millis
const readTimestamp = (value: string | number) => {
  const ms = typeof value === "number" ? value : Date.parse(value);
  if (!Number.isFinite(ms)) {
    throw new RouteError(`The host reported "${value}" as a time`, 502);
  }
  return ms;
};

const readResult = (
  wire: z.infer<typeof resultWireSchema>,
): ProvisionResult => ({
  index: wire.index,
  name: wire.name,
  stablePort: wire.stablePort,
  fingerprint: readFingerprint(wire.fingerprint),
  runtimeFingerprint: wire.runtimeFingerprint
    ? {
        brand: wire.runtimeFingerprint.brand ?? null,
        miit: wire.runtimeFingerprint.miit ?? null,
      }
    : null,
  fingerprintOk: wire.fingerprintOk ?? null,
  androidId: wire.androidId ?? null,
  adbOk: wire.adbOk ?? null,
  error: wire.error ?? null,
});

const readInventory = (
  wire: z.infer<typeof inventoryWireSchema>,
): EmulatorInventory => ({
  readAt: readTimestamp(wire.readAt),
  hostname: wire.hostname,
  mumuDir: wire.mumuDir,
  maxIndex: wire.maxIndex,
  nextFreeIndex: wire.nextFreeIndex ?? null,
  template: { index: wire.template.index, ...readFingerprint(wire.template) },
  instances: wire.instances.map((instance) => ({
    index: instance.index,
    name: instance.name,
    stablePort: instance.stablePort,
    running: instance.running,
    adbMode: matchMember(EMULATOR_ADB_MODES, instance.adbMode) ?? "unknown",
    livePort: instance.livePort ?? null,
    fingerprint: readFingerprint(instance.fingerprint),
    fingerprintOk: instance.fingerprintOk ?? null,
  })),
});

const readJob = (wire: z.infer<typeof jobWireSchema>): ProvisionJob => {
  const state = matchMember(PROVISION_JOB_STATES, wire.state);
  // A state the console cannot name is never guessed at: guessing turns a fingerprint mismatch,
  // whose instance is deliberately left shut down, into an emulator reported as ready to wire up.
  // Only the state is gated — the rest are labels, and an unknown job legitimately carries none.
  if (!state) {
    throw new RouteError(
      `The host called job ${wire.jobId} "${wire.state}", which the console cannot read`,
      502,
    );
  }

  return {
    jobId: wire.jobId,
    action: matchMember(PROVISION_ACTIONS, wire.action),
    state,
    step: matchMember(PROVISION_STEPS, wire.step),
    message: wire.message ?? "",
    startedAt: wire.startedAt == null ? null : readTimestamp(wire.startedAt),
    finishedAt: wire.finishedAt == null ? null : readTimestamp(wire.finishedAt),
    template: wire.template ? readFingerprint(wire.template) : null,
    results: (wire.results ?? []).map(readResult),
  };
};

const readData = <T>(
  name: BotCommandName,
  schema: z.ZodType<T>,
  ack: BotCommandAck,
) => {
  const result = schema.safeParse(ack.data);
  if (!result.success) {
    throw new RouteError(
      `Bot service answered ${name} with a payload the console cannot read: ${issueText(result.error)}`,
      502,
    );
  }
  return result.data;
};

export const readHostMetrics = async (ip: Bot["ip"]): Promise<HostMetrics> => {
  const ack = await sendCommand({ name: "getHostMetrics", ip });
  const wire = readData("getHostMetrics", hostMetricsWireSchema, ack);
  return {
    readAt: readTimestamp(wire.readAt),
    hostname: wire.hostname,
    cpuPercent: wire.cpuPercent ?? null,
    memoryTotalMb: wire.memoryTotalMb,
    memoryFreeMb: wire.memoryFreeMb,
    bootedAt: readTimestamp(wire.bootedAt),
    disks: wire.disks ?? [],
    gpu: wire.gpu ?? null,
    adbRemapRanAt: wire.adbRemapRanAt
      ? readTimestamp(wire.adbRemapRanAt)
      : null,
    // host-metrics only enumerates instances that are running, so this is the running count
    runningEmulators: (wire.emulators ?? []).length,
  };
};

export const readEmulatorInventory = async (
  ip: Bot["ip"],
): Promise<EmulatorInventory> => {
  const ack = await sendCommand({ name: "getEmulatorInventory", ip });
  return readInventory(
    readData("getEmulatorInventory", inventoryWireSchema, ack),
  );
};

export const readProvisionJob = async (
  ip: Bot["ip"],
  jobId: ProvisionJob["jobId"],
): Promise<ProvisionJob> => {
  const ack = await sendCommand({ name: "getProvisionStatus", ip, jobId });
  return readJob(readData("getProvisionStatus", jobWireSchema, ack));
};

export const provisionEmulators = async ({
  ip,
  instances,
  template,
}: ProvisionRequest): Promise<ProvisionJobHandle> => {
  // Resolved here rather than taken from the browser: the account is what an operator picks, and
  // the device it wears is whatever its row says — there is no way to send a made-up one
  const identities = await readProvisionIdentities(
    instances.map(({ botId }) => botId),
  );

  const ack = await sendCommand({
    name: "provisionEmulator",
    ip,
    names: instances.map(({ name }) => name),
    identities,
    template,
  });
  return readData("provisionEmulator", jobHandleSchema, ack);
};

export const renameEmulator = async ({
  ip,
  index,
  name,
}: RenameRequest): Promise<ProvisionJobHandle> => {
  const ack = await sendCommand({
    name: "renameEmulator",
    ip,
    index,
    emulatorName: name,
  });
  return readData("renameEmulator", jobHandleSchema, ack);
};

export const deleteEmulator = async ({
  ip,
  index,
  name,
}: DeleteRequest): Promise<ProvisionJobHandle> => {
  const ack = await sendCommand({
    name: "deleteEmulator",
    ip,
    index,
    emulatorName: name,
  });
  return readData("deleteEmulator", jobHandleSchema, ack);
};

export const probeEmulatorAdb = async (
  ip: Bot["ip"],
  adbPort: NonNullable<Bot["adbPort"]>,
): Promise<EmulatorAdbProbe> => {
  const ack = await sendCommand({ name: "probeEmulatorAdb", ip, adbPort });
  const probe = readData("probeEmulatorAdb", probeWireSchema, ack);
  return {
    reachable: probe.reachable,
    detail: probe.detail ?? "The bot service reported no detail",
  };
};
