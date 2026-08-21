import type { BotIdentity } from "@bloxswaps/database";
import { z } from "zod";

// PowerShell's ConvertTo-Json collapses a one-element array to a bare object, so accept both forms.
const jsonArray = <TItem extends z.ZodTypeAny>(item: TItem) =>
  z.preprocess(
    (value) =>
      value === null || value === undefined
        ? []
        : Array.isArray(value)
          ? value
          : [value],
    z.array(item),
  );

// A phone_* key MuMu has never held is absent from the host's JSON, so no field is guaranteed.
const EmulatorFingerprintSchema = z.object({
  brand: z.string().nullish(),
  model: z.string().nullish(),
  miit: z.string().nullish(),
  imei: z.string().nullish(),
});

// Android exposes only two of the four as properties — ro.product.brand and ro.product.model. MuMu
// writes all four in one pass, so these two are what proves the write took.
const EmulatorRuntimeFingerprintSchema = z.object({
  brand: z.string().nullish(),
  miit: z.string().nullish(),
});

const EmulatorInstanceSchema = z.object({
  index: z.number().int(),
  name: z.string(),
  stablePort: z.number().int(),
  running: z.boolean(),
  // Last dotted segment of MuMu's adb_debug_setting: local_connect | remote_connect | close_connect.
  // Null on a build that omits device_thumbnail, or a clone with no customer_config.json yet.
  adbMode: z.string().nullish(),
  livePort: z.number().int().nullish(),
  fingerprint: EmulatorFingerprintSchema,
  // Null on an index no account has claimed: a parked clone wears whatever MuMu randomised for it,
  // and there is nothing yet for that to be wrong against.
  fingerprintOk: z.boolean().nullish(),
});

const EmulatorInventorySchema = z.object({
  readAt: z.string(),
  hostname: z.string(),
  mumuDir: z.string(),
  maxIndex: z.number().int(),
  // null once every index up to maxIndex is taken
  nextFreeIndex: z.number().int().nullish(),
  template: EmulatorFingerprintSchema.extend({ index: z.number().int() }),
  instances: jsonArray(EmulatorInstanceSchema),
});

const ProvisionResultSchema = z.object({
  index: z.number().int(),
  name: z.string(),
  stablePort: z.number().int(),
  // A rename never boots the guest, so only a provision job fills these in.
  fingerprint: EmulatorFingerprintSchema.nullish(),
  // What Android actually reported. `fingerprint` is the persisted config, which on a mismatch
  // still holds the identity values that were written, so only this can show the "actual" half.
  runtimeFingerprint: EmulatorRuntimeFingerprintSchema.nullish(),
  fingerprintOk: z.boolean().nullish(),
  androidId: z.string().nullish(),
  adbOk: z.boolean().nullish(),
  error: z.string().nullish(),
});

// The device identity of the account that will live on one clone. It belongs to the account, not
// to the host — a clone provisioned without one inherits whoever occupied the index before it.
export type ProvisionIdentity = Pick<
  BotIdentity,
  | "botId"
  | "androidId"
  | "phoneBrand"
  | "phoneModel"
  | "phoneMiit"
  | "phoneImei"
>;

const identityField = z.string().min(1);

// A malformed android_id or imei is written into the guest without complaint — `settings put
// secure android_id` takes any string — and only surfaces ten minutes later as Delta refusing to
// license the clone, so each names its own field rather than leaving a Zod dump to be read.
const ProvisionIdentitySchema = z.object({
  botId: identityField,
  androidId: z
    .string()
    .regex(/^[0-9a-f]{16}$/, "androidId must be 16 lowercase hex characters"),
  phoneBrand: identityField,
  phoneModel: identityField,
  phoneMiit: identityField,
  phoneImei: z.string().regex(/^\d{15}$/, "phoneImei must be 15 digits"),
}) satisfies z.ZodType<ProvisionIdentity>;

const ProvisionIdentitiesSchema = z
  .object({
    names: z.array(z.string()),
    identities: z.array(ProvisionIdentitySchema),
  })
  .refine(({ names, identities }) => names.length === identities.length, {
    message: "a provision needs exactly one identity per name",
    path: ["identities"],
  });

const ProvisionJobSchema = z.object({ jobId: z.string().uuid() });

const ProvisionStatusSchema = z.object({
  jobId: z.string().uuid(),
  // Null for a job this host has never heard of, which answers with a state and nothing else.
  action: z.string().nullish(),
  state: z.enum(["running", "ready", "fingerprint-mismatch", "error"]),
  step: z.string().nullish(),
  message: z.string().nullish(),
  startedAt: z.string().nullish(),
  finishedAt: z.string().nullish(),
  // The expected half of expected-vs-actual: the Template fingerprint this job cloned from.
  template: EmulatorFingerprintSchema.nullish(),
  results: jsonArray(ProvisionResultSchema),
});

const HostDiskSchema = z.object({
  drive: z.string(),
  freeGb: z.number(),
  totalGb: z.number(),
});

// Absent on a host with no nvidia-smi, so headroom has to survive having no GPU reading at all
const HostGpuSchema = z.object({
  name: z.string(),
  vramUsedMb: z.number().int(),
  vramTotalMb: z.number().int(),
  utilisation: z.number().int(),
});

const HostEmulatorSchema = z.object({
  index: z.number().int(),
  stablePort: z.number().int(),
  livePort: z.number().int().nullish(),
  remapState: z.string().nullish(),
  // instance | proxy | proxy-dangling | none — who actually serves the stable port
  servedBy: z.string(),
  adbOk: z.boolean(),
  bootedAt: z.string(),
});

const HostMetricsSchema = z.object({
  readAt: z.string(),
  hostname: z.string(),
  // Win32_Processor reports LoadPercentage per socket and can return nothing at all for a sample
  cpuPercent: z.number().nullish(),
  memoryTotalMb: z.number().int(),
  memoryFreeMb: z.number().int(),
  bootedAt: z.string(),
  disks: jsonArray(HostDiskSchema),
  gpu: HostGpuSchema.nullish(),
  adbRemapRanAt: z.string().nullish(),
  emulators: jsonArray(HostEmulatorSchema),
});

export type HostMetrics = z.infer<typeof HostMetricsSchema>;
export type EmulatorFingerprint = z.infer<typeof EmulatorFingerprintSchema>;
export type EmulatorRuntimeFingerprint = z.infer<
  typeof EmulatorRuntimeFingerprintSchema
>;
export type EmulatorInstance = z.infer<typeof EmulatorInstanceSchema>;
export type EmulatorInventory = z.infer<typeof EmulatorInventorySchema>;
export type ProvisionJob = z.infer<typeof ProvisionJobSchema>;
export type ProvisionResult = z.infer<typeof ProvisionResultSchema>;
export type ProvisionStatus = z.infer<typeof ProvisionStatusSchema>;

const validator =
  <TSchema extends z.ZodTypeAny>(schema: TSchema, label: string) =>
  (raw: unknown): z.infer<TSchema> => {
    const result = schema.safeParse(raw);
    if (!result.success)
      throw new Error(
        `${label} from the emulator host is malformed: ${JSON.stringify(result.error.format())}`,
      );
    return result.data;
  };

export const validateEmulatorInventory = validator(
  EmulatorInventorySchema,
  "Emulator inventory",
);
export const validateProvisionJob = validator(
  ProvisionJobSchema,
  "Provision job id",
);
export const validateProvisionStatus = validator(
  ProvisionStatusSchema,
  "Provision status",
);
export const validateHostMetrics = validator(HostMetricsSchema, "Host metrics");

// Returns the parsed array rather than the input: Zod strips anything past the six fields, so what
// reaches the host is the identity and nothing else.
export const validateProvisionIdentities = (request: {
  names: EmulatorInstance["name"][];
  identities: ProvisionIdentity[];
}): ProvisionIdentity[] => {
  const result = ProvisionIdentitiesSchema.safeParse(request);
  if (!result.success)
    throw new Error(
      `Provision identities are unusable: ${JSON.stringify(result.error.format())}`,
    );
  return result.data.identities;
};
