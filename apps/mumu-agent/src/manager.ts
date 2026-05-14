import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import {
  CLONE_TIMEOUT_MS,
  CMD_TIMEOUT_MS,
  DEFAULT_MUMU_PATH,
  MUMU_MANAGER_EXE,
} from "./constants.js";
import { MuMuError } from "./errors.js";
import type { MuMuInfoMap, MuMuVmInfo } from "./types.js";

const execFileAsync = promisify(execFile);

export type ControlAction = "launch" | "shutdown" | "restart";

export interface MuMuManagerOptions {
  // Directory containing MuMuManager.exe. Defaults to the standard install path.
  mumuPath?: string;
}

/**
 * Thin typed wrapper around MuMuManager.exe. Every method shells out to the
 * local CLI — there is no remote mode, so this must run on the VPS hosting the
 * emulators.
 */
export class MuMuManager {
  private readonly exePath: string;
  private readonly cwd: string;

  constructor(options: MuMuManagerOptions = {}) {
    this.cwd = options.mumuPath ?? DEFAULT_MUMU_PATH;
    this.exePath = join(this.cwd, MUMU_MANAGER_EXE);
  }

  private async run(
    args: string[],
    timeoutMs = CMD_TIMEOUT_MS,
  ): Promise<string> {
    try {
      const { stdout } = await execFileAsync(this.exePath, args, {
        cwd: this.cwd,
        timeout: timeoutMs,
        windowsHide: true,
        maxBuffer: 8 * 1024 * 1024,
      });
      return stdout.trim();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const stderr =
        error && typeof error === "object" && "stderr" in error
          ? String((error as { stderr: unknown }).stderr)
          : "";
      throw new MuMuError(args, message, stderr);
    }
  }

  private parseJson<T>(raw: string, args: string[]): T {
    try {
      return JSON.parse(raw) as T;
    } catch {
      throw new MuMuError(args, `invalid JSON output: ${raw.slice(0, 200)}`);
    }
  }

  /** Info for every player, keyed by index string. */
  async getAllInfo(): Promise<MuMuInfoMap> {
    const args = ["info", "--vmindex", "all"];
    return this.parseJson<MuMuInfoMap>(await this.run(args), args);
  }

  /** Info for a single player. */
  async getInfo(vmIndex: string | number): Promise<MuMuVmInfo> {
    const index = String(vmIndex);
    const args = ["info", "--vmindex", index];
    const parsed = this.parseJson<Record<string, unknown>>(
      await this.run(args),
      args,
    );
    // `info --vmindex <i>` returns the VM object directly; `--vmindex all` is keyed.
    const vm = (typeof parsed.index === "string" ? parsed : parsed[index]) as
      | MuMuVmInfo
      | undefined;
    if (!vm) throw new MuMuError(args, `no VM at index ${index}`);
    return vm;
  }

  /** Read specific setting keys for a player. */
  async getSettings(
    vmIndex: string | number,
    keys: readonly string[],
  ): Promise<Record<string, string>> {
    if (keys.length === 0)
      throw new Error("getSettings requires at least one key");
    const args = ["setting", "--vmindex", String(vmIndex)];
    for (const key of keys) args.push("--key", key);
    return this.parseJson<Record<string, string>>(await this.run(args), args);
  }

  /** Write one or more setting keys for a player. */
  async setSettings(
    vmIndex: string | number,
    values: Record<string, string>,
  ): Promise<void> {
    const keys = Object.keys(values);
    if (keys.length === 0)
      throw new Error("setSettings requires at least one value");
    const args = ["setting", "--vmindex", String(vmIndex)];
    for (const key of keys) {
      const value = values[key];
      // "__null__" is the CLI's reserved empty-value token — reject it as a
      // literal so a real "__null__" value can't silently become empty.
      if (value === "__null__")
        throw new Error(`setting "${key}": "__null__" is a reserved value`);
      args.push("--key", key, "--value", value === "" ? "__null__" : value);
    }
    await this.run(args);
  }

  /** Set a simulated property (android_id, mac_address, imei) for a player. */
  async setSimulation(
    vmIndex: string | number,
    key: string,
    value: string,
  ): Promise<void> {
    // "__null__" is the CLI's reserved empty-value token (see setSettings).
    if (value === "__null__")
      throw new Error(`simulation "${key}": "__null__" is a reserved value`);
    await this.run([
      "simulation",
      "--vmindex",
      String(vmIndex),
      "--simu_key",
      key,
      "--simu_value",
      value === "" ? "__null__" : value,
    ]);
  }

  /** Clone a player. The new player(s) appear at fresh indices. */
  async clone(sourceIndex: string | number, count = 1): Promise<void> {
    await this.run(
      ["clone", "--vmindex", String(sourceIndex), "--number", String(count)],
      CLONE_TIMEOUT_MS,
    );
  }

  /** Launch / shutdown / restart a player. */
  async control(
    vmIndex: string | number,
    action: ControlAction,
  ): Promise<void> {
    await this.run(["control", "--vmindex", String(vmIndex), action]);
  }

  /** Rename a player. */
  async rename(vmIndex: string | number, name: string): Promise<void> {
    await this.run(["rename", "--vmindex", String(vmIndex), "--name", name]);
  }
}
