import {
  EMULATOR_ADB_PORT_BASE,
  EMULATOR_ADB_PORT_STRIDE,
  MAX_EMULATOR_INDEX,
} from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import {
  EMULATOR_ADB_PROBE_TIMEOUT_MS,
  EMULATOR_INVENTORY_SCRIPT_PATH,
  EMULATOR_PROVISION_SCRIPT_PATH,
  HOST_METRICS_SCRIPT_PATH,
} from "../../constants/bot.constants";
import {
  type EmulatorInstance,
  type EmulatorInventory,
  type HostMetrics,
  type ProvisionIdentity,
  type ProvisionJob,
  type ProvisionStatus,
  validateEmulatorInventory,
  validateHostMetrics,
  validateProvisionIdentities,
  validateProvisionJob,
  validateProvisionStatus,
} from "../../schemas/bot/emulator.schema";
import { AdbService } from "./adb.service";

// ssh concatenates the remote args into one string for the host's shell, so an operator-supplied
// value is refused outright unless it is a bare address/name — quoting it there is not enough.
const HOST_IP_PATTERN = /^\d{1,3}(\.\d{1,3}){3}$/;
const INSTANCE_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;
const JOB_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EmulatorAdbProbe {
  reachable: boolean;
  detail: string;
}

/**
 * Drives the MuMu host scripts over SSH so the console can inventory, provision and rename
 * emulators. Every mutation is asynchronous by design: MuMuManager's launch/clone no-op in session 0
 * (where SSH lands), so the host scripts hand the work to an interactive scheduled task and answer
 * with a job id the caller polls.
 */
@Injectable()
export class EmulatorService {
  private readonly logger = new Logger(EmulatorService.name);

  constructor(
    private readonly adbService: AdbService,
    private readonly prisma: PrismaService,
  ) {}

  private assertHost(ip: Bot["ip"]): void {
    if (!HOST_IP_PATTERN.test(ip))
      throw new Error(`Not an emulator host address: ${ip}`);
  }

  private assertIndex(index: EmulatorInstance["index"]): void {
    if (!Number.isInteger(index) || index < 0 || index > MAX_EMULATOR_INDEX)
      throw new Error(
        `Emulator index must be between 0 and ${MAX_EMULATOR_INDEX}, got ${index}`,
      );
  }

  private assertName(name: EmulatorInstance["name"]): void {
    if (!INSTANCE_NAME_PATTERN.test(name))
      throw new Error(`Not a usable emulator name: ${name}`);
  }

  private async runHostScript(ip: Bot["ip"], args: string[]): Promise<unknown> {
    const output = await this.adbService.executeSshCommand(ip, [
      "powershell",
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      ...args,
    ]);

    let payload: unknown;
    try {
      payload = JSON.parse(output);
    } catch {
      throw new Error(
        `Emulator host ${ip} did not answer with JSON: ${output.slice(0, 300)}`,
      );
    }

    // The host scripts refuse a request with {"error":"..."} and exit 0 on purpose: a non-zero exit
    // makes execFile reject and discard stdout, which is how a readable failure becomes unreadable.
    const refusal = (payload as { error?: unknown } | null)?.error;
    if (typeof refusal === "string")
      throw new Error(`Emulator host ${ip} refused: ${refusal}`);

    return payload;
  }

  async getInventory(ip: Bot["ip"]): Promise<EmulatorInventory> {
    this.assertHost(ip);

    return validateEmulatorInventory(
      await this.runHostScript(ip, [EMULATOR_INVENTORY_SCRIPT_PATH]),
    );
  }

  async getHostMetrics(ip: Bot["ip"]): Promise<HostMetrics> {
    this.assertHost(ip);

    return validateHostMetrics(
      await this.runHostScript(ip, [HOST_METRICS_SCRIPT_PATH]),
    );
  }

  async provision(
    ip: Bot["ip"],
    names: EmulatorInstance["name"][],
    identities: ProvisionIdentity[],
    template?: EmulatorInstance["index"],
  ): Promise<ProvisionJob> {
    this.assertHost(ip);
    if (names.length === 0)
      throw new Error("At least one emulator name is required");
    for (const name of names) this.assertName(name);
    if (template !== undefined) this.assertIndex(template);

    const parsedIdentities = validateProvisionIdentities({ names, identities });

    const args = [
      EMULATOR_PROVISION_SCRIPT_PATH,
      "-Action",
      "Provision",
      "-Names",
      names.join(","),
      // Base64 because ssh hands the remote args to the host's shell as one line, where the commas
      // and quotes of raw JSON bind to the wrong parameter without a word of complaint.
      "-IdentitiesB64",
      Buffer.from(JSON.stringify(parsedIdentities), "utf8").toString("base64"),
    ];
    if (template !== undefined) args.push("-Template", String(template));

    const job = validateProvisionJob(await this.runHostScript(ip, args));
    this.logger.warn(
      `Provisioning ${names.length} emulator(s) on ${ip} as job ${job.jobId}: ${names.join(", ")}`,
    );
    return job;
  }

  async rename(
    ip: Bot["ip"],
    index: EmulatorInstance["index"],
    name: EmulatorInstance["name"],
  ): Promise<ProvisionJob> {
    this.assertHost(ip);
    this.assertIndex(index);
    this.assertName(name);

    const job = validateProvisionJob(
      await this.runHostScript(ip, [
        EMULATOR_PROVISION_SCRIPT_PATH,
        "-Action",
        "Rename",
        "-Index",
        String(index),
        "-Name",
        name,
      ]),
    );
    this.logger.warn(
      `Renaming emulator ${index} on ${ip} to ${name} as job ${job.jobId}`,
    );
    return job;
  }

  // An instance owns the whole 32-port block from its stable port, and MuMu falls back to a later
  // port in that block when the first is busy — so a bot wired to any of them is on this instance.
  private async unwireBotsOn(
    ip: Bot["ip"],
    index: EmulatorInstance["index"],
  ): Promise<Pick<Bot, "name">[]> {
    const stablePort =
      EMULATOR_ADB_PORT_BASE + EMULATOR_ADB_PORT_STRIDE * index;

    return this.prisma.bot.updateManyAndReturn({
      where: {
        ip,
        adbPort: { gte: stablePort, lt: stablePort + EMULATOR_ADB_PORT_STRIDE },
      },
      data: { adbPort: null },
      select: { name: true },
    });
  }

  /**
   * Wipes an instance off the host. `name` is the operator's confirmation, re-checked host-side
   * against the live instance list. Bots pointing into the instance's adb block are unwired once the
   * host has queued the job, so a refused delete leaves the roster untouched.
   */
  async delete(
    ip: Bot["ip"],
    index: EmulatorInstance["index"],
    name: EmulatorInstance["name"],
  ): Promise<ProvisionJob> {
    this.assertHost(ip);
    this.assertIndex(index);
    this.assertName(name);

    const job = validateProvisionJob(
      await this.runHostScript(ip, [
        EMULATOR_PROVISION_SCRIPT_PATH,
        "-Action",
        "Delete",
        "-Index",
        String(index),
        "-Name",
        name,
      ]),
    );
    this.logger.warn(
      `Deleting emulator ${index} (${name}) on ${ip} as job ${job.jobId}`,
    );

    const unwired = await this.unwireBotsOn(ip, index);
    if (unwired.length > 0)
      this.logger.warn(
        `Unwired ${unwired.map((bot) => bot.name).join(", ")} from emulator ${index} on ${ip}`,
      );

    return job;
  }

  async getJobStatus(
    ip: Bot["ip"],
    jobId: ProvisionStatus["jobId"],
  ): Promise<ProvisionStatus> {
    this.assertHost(ip);
    if (!JOB_ID_PATTERN.test(jobId))
      throw new Error(`Not a provisioning job id: ${jobId}`);

    return validateProvisionStatus(
      await this.runHostScript(ip, [
        EMULATOR_PROVISION_SCRIPT_PATH,
        "-Action",
        "Status",
        "-JobId",
        jobId,
      ]),
    );
  }

  async probeAdb(
    ip: Bot["ip"],
    adbPort: NonNullable<Bot["adbPort"]>,
  ): Promise<EmulatorAdbProbe> {
    this.assertHost(ip);
    if (!Number.isInteger(adbPort) || adbPort < 1 || adbPort > 65535)
      throw new Error(`Not an adb port: ${adbPort}`);

    try {
      await this.adbService.connectToDevice(
        ip,
        adbPort,
        EMULATOR_ADB_PROBE_TIMEOUT_MS,
      );
      return { reachable: true, detail: `${ip}:${adbPort} answered adb` };
    } catch (error) {
      // A probe reports what it measured, so an unreachable device is the answer, not a failure —
      // the console rewires a bot before the host is up and shows this verdict as-is.
      return {
        reachable: false,
        detail: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }
}
