import { setTimeout as delay } from "node:timers/promises";
import { DELTA_KEY_RESET_HOURS } from "@bloxswaps/common";
import type { Bot, BotHandover, DeltaKey } from "@bloxswaps/database";
import { BotCycleState, HandoverOutcome } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  DELTA_KEY_POOL_ADVISORY_LOCK,
  DELTA_LICENSE_FILE_PATH,
  ROTATION_DEFAULT_SHIFT_MINUTES,
  ROTATION_DEFAULT_STAGGER_MINUTES,
  ROTATION_DEFAULT_TICK_SECONDS,
  ROTATION_HANDOVER_POLL_MS,
  ROTATION_HANDOVER_TIMEOUT_MS,
  ROTATION_PROVISION_POLL_MS,
  ROTATION_PROVISION_TIMEOUT_MS,
} from "../../constants/rotation.constants";
import type { ProvisionStatus } from "../../schemas/bot/emulator.schema";
import { BotService } from "../bot/bot.service";
import { EmulatorService } from "../bot/emulator.service";
import { HandoverService } from "../handover/handover.service";

// A bot that carries the fields the scheduler rotates on, guaranteed non-null by the query filter.
type RotatingBot = Bot & {
  rotationPosition: NonNullable<Bot["rotationPosition"]>;
  shiftOrder: NonNullable<Bot["shiftOrder"]>;
};

// Outcome of trying to move the outgoing bot's inventory: "completed"/"failed" are terminal handover
// rows; "pending" means the wait timed out with the row still live; "not-started" means begin() never
// created a row (e.g. a bot was not connected) so nothing physically moved.
type HandoverResult = "completed" | "failed" | "pending" | "not-started";

/**
 * Drives the account rotation: on a fixed cadence it finds each trading position whose shift has
 * elapsed and swaps the active account for the next one — provisioning the incoming clone, rebinding
 * its Delta key, moving the outgoing inventory over, and retiring the outgoing.
 *
 * OFF unless BOT_ROTATION_ENABLED=true, and a dry run unless BOT_ROTATION_DRY_RUN=false. A dry run
 * runs every reachable step for real (host provision, adb probe, key bind, handover attempt) but
 * advances the cycle regardless of whether the in-game handover completed, so the rotation is
 * watchable without two live bots, and it never wipes a clone.
 */
@Injectable()
export class ShiftSchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ShiftSchedulerService.name);
  private readonly swapping = new Set<RotatingBot["rotationPosition"]>();
  private ticking = false;
  private timer: NodeJS.Timeout | null = null;

  private readonly enabled: boolean;
  private readonly dryRun: boolean;
  // Skip the clone-cut in a live swap and rebind the key onto the already-booted incoming emulator.
  // For testing the Delta rebind + handover on two standing emulators without re-provisioning a slot.
  private readonly skipProvision: boolean;
  private readonly shiftLengthMs: number;
  private readonly tickMs: number;
  private readonly staggerMs: number;
  private readonly deltaKeyFilePath: string;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly emulator: EmulatorService,
    private readonly handover: HandoverService,
    private readonly botService: BotService,
  ) {
    this.enabled = this.config.get("BOT_ROTATION_ENABLED", "false") === "true";
    this.dryRun = this.config.get("BOT_ROTATION_DRY_RUN", "true") !== "false";
    this.skipProvision =
      this.config.get("BOT_ROTATION_SKIP_PROVISION", "false") === "true";
    this.shiftLengthMs =
      this.readNumber(
        "BOT_SHIFT_LENGTH_MINUTES",
        ROTATION_DEFAULT_SHIFT_MINUTES,
      ) * 60_000;
    this.tickMs =
      this.readNumber(
        "BOT_ROTATION_TICK_SECONDS",
        ROTATION_DEFAULT_TICK_SECONDS,
      ) * 1_000;
    this.staggerMs =
      this.readNumber(
        "BOT_ROTATION_STAGGER_MINUTES",
        ROTATION_DEFAULT_STAGGER_MINUTES,
      ) * 60_000;
    this.deltaKeyFilePath = this.config.get(
      "BOT_DELTA_KEY_FILE_PATH",
      DELTA_LICENSE_FILE_PATH,
    );
  }

  onModuleInit(): void {
    if (!this.enabled) {
      this.logger.log(
        "Shift scheduler disabled (set BOT_ROTATION_ENABLED=true to run)",
      );
      return;
    }
    this.logger.warn(
      `Shift scheduler ON — dryRun=${this.dryRun}, skipProvision=${this.skipProvision}, shift=${this.shiftLengthMs / 60_000}min, tick=${this.tickMs / 1_000}s, stagger=${this.staggerMs / 60_000}min`,
    );
    this.timer = setInterval(() => {
      void this.tick();
    }, this.tickMs);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  // Ticks never overlap: a swap can outrun the tick interval, and a second pass over the same
  // position mid-swap would double-fire. The per-position guard covers swaps; this covers the read.
  private async tick(): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    try {
      const bots = (await this.prisma.bot.findMany({
        where: {
          enabled: true,
          rotationPosition: { not: null },
          shiftOrder: { not: null },
        },
        orderBy: [{ rotationPosition: "asc" }, { shiftOrder: "asc" }],
      })) as RotatingBot[];

      const byPosition = new Map<
        RotatingBot["rotationPosition"],
        RotatingBot[]
      >();
      for (const bot of bots) {
        const members = byPosition.get(bot.rotationPosition) ?? [];
        members.push(bot);
        byPosition.set(bot.rotationPosition, members);
      }

      for (const [position, members] of byPosition) {
        if (this.swapping.has(position)) continue;
        await this.evaluatePosition(position, members).catch((error: unknown) =>
          this.logger.error(
            `Position ${position} evaluation failed: ${this.msg(error)}`,
          ),
        );
      }
    } catch (error) {
      this.logger.error(`Shift tick failed: ${this.msg(error)}`);
    } finally {
      this.ticking = false;
    }
  }

  private async evaluatePosition(
    position: RotatingBot["rotationPosition"],
    members: RotatingBot[],
  ): Promise<void> {
    if (members.length < 2) {
      this.logger.debug(
        `Position ${position} has ${members.length} account(s) — needs 2+ to rotate`,
      );
      return;
    }

    const active = members.find(
      (bot) => bot.cycleState === BotCycleState.ACTIVE,
    );
    if (!active) {
      // Only cold-start a position where every account is idle and no handover is in flight. A member
      // in a transitional state, or a PENDING handover row, means the position is mid-swap or was left
      // for an operator after a failure — re-activating it would clobber that and could race a running
      // handover into a double-active/oversell.
      const allIdle = members.every(
        (bot) => bot.cycleState === BotCycleState.IDLE,
      );
      if (allIdle && !(await this.hasPendingHandover(members))) {
        await this.bootstrap(position, members[0]);
      } else {
        this.logger.warn(
          `Position ${position} has no active account but is not idle (mid-swap or awaiting an operator) — not bootstrapping`,
        );
      }
      return;
    }

    const openShift = await this.prisma.botShift.findFirst({
      where: { botId: active.id, endedAt: null },
      orderBy: { startsAt: "desc" },
      select: { startedAt: true, startsAt: true },
    });
    const startedAt = openShift?.startedAt ?? openShift?.startsAt ?? null;
    if (!startedAt) {
      // Active with no open shift row — start the clock now rather than swap on an unknown age.
      await this.openShift(active.id);
      return;
    }

    const elapsed = Date.now() - startedAt.getTime();
    const due = this.shiftLengthMs + position * this.staggerMs;
    if (elapsed < due) return;

    const incoming = this.nextMember(members, active);
    void this.runSwap(position, active, incoming);
  }

  // First account onto an idle position: make it active and open its shift so the next tick has a
  // clock to measure. Never treated as a handover — there is no outgoing account yet.
  private async bootstrap(
    position: RotatingBot["rotationPosition"],
    bot: RotatingBot,
  ): Promise<void> {
    this.logger.warn(
      `Position ${position} idle — bootstrapping ${bot.name} as the first active account`,
    );
    await this.setState(bot.id, BotCycleState.ACTIVE);
    await this.openShift(bot.id);
  }

  private nextMember(members: RotatingBot[], active: RotatingBot): RotatingBot {
    const index = members.findIndex((bot) => bot.id === active.id);
    return members[(index + 1) % members.length];
  }

  private async runSwap(
    position: RotatingBot["rotationPosition"],
    outgoing: RotatingBot,
    incoming: RotatingBot,
  ): Promise<void> {
    this.swapping.add(position);
    this.logger.warn(
      `Swap position ${position}: ${outgoing.name} → ${incoming.name} (dryRun=${this.dryRun})`,
    );
    try {
      await this.setState(incoming.id, BotCycleState.WARMING);
      // Provision and key rebind are preconditions for a correct swap: on the live path a failure here
      // throws and the swap aborts BEFORE the outgoing is drained; in a dry run they are best-effort so
      // the demo shows how far the path got. Proxy and probe are diagnostic and stay best-effort.
      await this.precondition("provision + boot incoming", () =>
        this.warmIncoming(incoming),
      );
      await this.precondition("rebind Delta key", () =>
        this.rebindDeltaKey(incoming),
      );
      await this.step("apply proxy", () => this.applyProxy(incoming));
      await this.step("probe incoming adb", () => this.probe(incoming));

      await this.setState(outgoing.id, BotCycleState.DRAINING);
      const result = await this.attemptHandover(outgoing, incoming);

      if (result === "completed") {
        await this.finishSwap(position, outgoing, incoming, true);
      } else if (result === "not-started" && this.dryRun) {
        // Dry run with no real handover running (begin() threw, e.g. bots not connected): advance the
        // cycle ourselves so the rotation is watchable without two live bots.
        await this.finishSwap(position, outgoing, incoming, false);
      } else if (result === "not-started") {
        // Live path, nothing moved (the handover never started) — roll back and retry next shift.
        this.logger.warn(
          `Swap position ${position}: handover could not start — rolling back`,
        );
        await this.rollback(position, outgoing, incoming);
      } else {
        // A real handover ran and did not confirm COMPLETED (failed, or still pending past the wait):
        // inventory may have moved, so never advance states here — leave the pair for an operator.
        this.logger.error(
          `Swap position ${position}: handover ${result}; inventory may have moved — leaving ${outgoing.name}/${incoming.name} for an operator`,
        );
      }
    } catch (error) {
      // A precondition threw on the live path, before the outgoing was drained. Undo the WARMING and
      // leave the outgoing on shift; the swap retries next tick.
      this.logger.error(
        `Swap position ${position} aborted before handover: ${this.msg(error)}`,
      );
      await this.rollback(position, outgoing, incoming).catch(
        (error: unknown) =>
          this.logger.error(
            `Swap position ${position} rollback failed: ${this.msg(error)}`,
          ),
      );
    } finally {
      this.swapping.delete(position);
    }
  }

  // Nothing physically moved: stand the incoming account back down and keep the outgoing on shift
  // (its original open shift is untouched). Safe only before any inventory transfer has started.
  private async rollback(
    position: RotatingBot["rotationPosition"],
    outgoing: RotatingBot,
    incoming: RotatingBot,
  ): Promise<void> {
    await this.setState(incoming.id, BotCycleState.IDLE);
    await this.setState(outgoing.id, BotCycleState.ACTIVE);
    this.logger.warn(
      `Swap position ${position} rolled back: ${outgoing.name} stays active`,
    );
  }

  private async attemptHandover(
    outgoing: RotatingBot,
    incoming: RotatingBot,
  ): Promise<HandoverResult> {
    let handoverId: BotHandover["id"];
    try {
      handoverId = await this.handover.begin(outgoing.id, incoming.id);
    } catch (error) {
      this.logger.warn(`Handover not started: ${this.msg(error)}`);
      return "not-started";
    }
    this.logger.log(`Handover ${handoverId} started — waiting for outcome`);
    return this.waitForHandover(handoverId);
  }

  private async waitForHandover(
    handoverId: BotHandover["id"],
  ): Promise<HandoverResult> {
    const deadline = Date.now() + ROTATION_HANDOVER_TIMEOUT_MS;
    for (;;) {
      const row = await this.prisma.botHandover.findUnique({
        where: { id: handoverId },
        select: { outcome: true },
      });
      if (row && row.outcome !== HandoverOutcome.PENDING)
        return row.outcome === HandoverOutcome.COMPLETED
          ? "completed"
          : "failed";
      if (Date.now() >= deadline) {
        this.logger.warn(
          `Handover ${handoverId} still pending after ${ROTATION_HANDOVER_TIMEOUT_MS / 1_000}s — giving up the wait`,
        );
        return "pending";
      }
      await delay(ROTATION_HANDOVER_POLL_MS);
    }
  }

  private async hasPendingHandover(members: RotatingBot[]): Promise<boolean> {
    const botIds = members.map((bot) => bot.id);
    const pending = await this.prisma.botHandover.count({
      where: {
        outcome: HandoverOutcome.PENDING,
        OR: [{ fromBotId: { in: botIds } }, { toBotId: { in: botIds } }],
      },
    });
    return pending > 0;
  }

  // Close the outgoing shift, hand the position to the incoming account, and open its shift. On a
  // real completed handover begin() already set the final cycle states; only a dry run advances
  // them here so the rotation keeps moving without two live bots.
  private async finishSwap(
    position: RotatingBot["rotationPosition"],
    outgoing: RotatingBot,
    incoming: RotatingBot,
    handedOver: boolean,
  ): Promise<void> {
    await this.prisma.botShift.updateMany({
      where: { botId: outgoing.id, endedAt: null },
      data: { endedAt: new Date() },
    });

    if (!handedOver) {
      await this.setState(outgoing.id, BotCycleState.IDLE);
      await this.setState(incoming.id, BotCycleState.ACTIVE);
    }

    await this.openShift(incoming.id);
    await this.step("recycle outgoing slot", () => this.recycleSlot(outgoing));
    this.logger.warn(
      `Swap position ${position} complete: ${incoming.name} is now the active account`,
    );
  }

  private async warmIncoming(incoming: RotatingBot): Promise<void> {
    const identity = await this.prisma.botIdentity.findUnique({
      where: { botId: incoming.id },
    });
    if (!identity)
      throw new Error(`${incoming.name} has no identity to provision`);

    if (this.dryRun) {
      // Real round trip to the host (proves the local→remote link) without cutting a clone every
      // cycle. A live swap would provision the identity onto a warm slot here.
      const inventory = await this.emulator.getInventory(incoming.ip);
      this.logger.log(
        `Dry run: host ${incoming.ip} reachable (${inventory.instances.length} instances) — would provision ${incoming.name} as ${identity.phoneModel}/${identity.androidId}`,
      );
      return;
    }

    if (this.skipProvision) {
      // The incoming emulator is already booted with this account; the swap only rebinds its key and
      // hands the inventory over. No clone is cut.
      this.logger.log(
        `Skip provision: ${incoming.name} assumed already booted — rebinding its Delta key in place`,
      );
      return;
    }

    const job = await this.emulator.provision(
      incoming.ip,
      [incoming.name],
      [
        {
          botId: identity.botId,
          androidId: identity.androidId,
          phoneBrand: identity.phoneBrand,
          phoneModel: identity.phoneModel,
          phoneMiit: identity.phoneMiit,
          phoneImei: identity.phoneImei,
        },
      ],
    );
    await this.waitForProvision(incoming.ip, job.jobId);
  }

  private async waitForProvision(
    ip: Bot["ip"],
    jobId: ProvisionStatus["jobId"],
  ): Promise<void> {
    const deadline = Date.now() + ROTATION_PROVISION_TIMEOUT_MS;
    for (;;) {
      const status = await this.emulator.getJobStatus(ip, jobId);
      if (status.state === "ready") return;
      if (status.state === "error" || status.state === "fingerprint-mismatch")
        throw new Error(
          `Provision job ${jobId} ended ${status.state}: ${status.message ?? "no detail"}`,
        );
      if (Date.now() >= deadline)
        throw new Error(`Provision job ${jobId} did not finish in time`);
      await delay(ROTATION_PROVISION_POLL_MS);
    }
  }

  private async rebindDeltaKey(incoming: RotatingBot): Promise<void> {
    const key = await this.selectDeltaKey(incoming);

    if (!this.deltaKeyFilePath) {
      this.logger.log(
        `Delta key ${this.mask(key.key)} bound to ${incoming.name} in DB — device write skipped (BOT_DELTA_KEY_FILE_PATH unset)`,
      );
      return;
    }
    await this.botService.applyDeltaKey(
      incoming.id,
      key.key,
      this.deltaKeyFilePath,
    );
  }

  // Prefer the key already bound to this account; otherwise draw the least-recently-bound free key
  // that has cleared Delta's re-point window, and bind it. Throws when the pool is dry. The whole
  // claim runs under one advisory lock in a transaction: the find-then-update is not atomic on its
  // own, so two positions swapping at once would otherwise draw the same free key.
  private async selectDeltaKey(incoming: RotatingBot): Promise<DeltaKey> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${DELTA_KEY_POOL_ADVISORY_LOCK}::bigint)`;

      const own = await tx.deltaKey.findUnique({
        where: { botId: incoming.id },
      });
      if (own && !own.disabled) return own;
      // A disabled own key still holds this botId; unbind it first, or binding a free key to the same
      // botId trips the unique(botId) constraint.
      if (own)
        await tx.deltaKey.update({
          where: { id: own.id },
          data: { botId: null },
        });

      const cutoff = new Date(Date.now() - DELTA_KEY_RESET_HOURS * 3_600_000);
      const free = await tx.deltaKey.findFirst({
        where: {
          disabled: false,
          botId: null,
          OR: [{ boundAt: null }, { boundAt: { lte: cutoff } }],
        },
        orderBy: { boundAt: { sort: "asc", nulls: "first" } },
      });
      if (!free)
        throw new Error(`No free Delta key available for ${incoming.name}`);

      const identity = await tx.botIdentity.findUnique({
        where: { botId: incoming.id },
        select: { androidId: true },
      });
      return tx.deltaKey.update({
        where: { id: free.id },
        data: {
          botId: incoming.id,
          boundAndroidId: identity?.androidId ?? null,
          boundAt: new Date(),
        },
      });
    });
  }

  // No bot-service hook drives setup-guest-proxy yet, so the proxy re-apply is a logged intent for
  // now — it belongs in the per-boot remap sweep, not the swap path.
  private async applyProxy(incoming: RotatingBot): Promise<void> {
    const identity = await this.prisma.botIdentity.findUnique({
      where: { botId: incoming.id },
      select: { proxyPeerId: true, exitIp: true },
    });
    this.logger.log(
      `Would apply proxy for ${incoming.name}: peer ${identity?.proxyPeerId ?? "?"} (exit ${identity?.exitIp ?? "?"})`,
    );
  }

  private async probe(incoming: RotatingBot): Promise<void> {
    if (!incoming.adbPort) {
      this.logger.log(`${incoming.name} has no adb port yet — probe skipped`);
      return;
    }
    const probe = await this.emulator.probeAdb(incoming.ip, incoming.adbPort);
    this.logger.log(`Probe ${incoming.name}: ${probe.detail}`);
  }

  // The outgoing clone's slot is recycled after its inventory has moved. Never in a dry run: the
  // test reuses the same two clones every cycle, so wiping one would break the next swap.
  private async recycleSlot(outgoing: RotatingBot): Promise<void> {
    if (this.dryRun) {
      this.logger.log(
        `Dry run: would recycle ${outgoing.name}'s emulator slot`,
      );
      return;
    }
    this.logger.warn(
      `Slot recycle for ${outgoing.name} is not wired yet — leaving the clone in place`,
    );
  }

  private async openShift(botId: Bot["id"]): Promise<void> {
    const startsAt = new Date();
    await this.prisma.botShift.create({
      data: {
        botId,
        startsAt,
        endsAt: new Date(startsAt.getTime() + this.shiftLengthMs),
        startedAt: startsAt,
      },
    });
  }

  private async setState(
    botId: Bot["id"],
    cycleState: Bot["cycleState"],
  ): Promise<void> {
    await this.prisma.bot.update({
      where: { id: botId },
      data: { cycleState },
    });
  }

  // Each swap step is best-effort: a failure is logged and the swap carries on, so the dry run shows
  // exactly how far the path got rather than stopping at the first unreachable piece.
  private async step(label: string, fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch (error) {
      this.logger.warn(`Step "${label}" failed: ${this.msg(error)}`);
    }
  }

  // A precondition for a correct live swap. Best-effort in a dry run (so the demo proceeds), but on
  // the live path it throws — runSwap catches it and aborts before the outgoing account is drained.
  private async precondition(
    label: string,
    fn: () => Promise<void>,
  ): Promise<void> {
    if (this.dryRun) return this.step(label, fn);
    try {
      await fn();
    } catch (error) {
      throw new Error(`${label} failed: ${this.msg(error)}`);
    }
  }

  private readNumber(key: string, fallback: number): number {
    const parsed = Number(this.config.get(key, String(fallback)));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  }

  private mask(key: DeltaKey["key"]): string {
    return key.length <= 8 ? "****" : `${key.slice(0, 4)}…${key.slice(-4)}`;
  }

  private msg(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
