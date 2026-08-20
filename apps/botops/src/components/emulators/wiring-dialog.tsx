"use client";

import type { Bot } from "@bloxswaps/database";
import { BotPicker } from "@botops/src/components/emulators/bot-picker";
import {
  useRenameEmulator,
  useWireBot,
} from "@botops/src/hooks/emulators/useEmulatorQueries";
import { formatHostPort } from "@botops/src/lib/format";
import type { BotState } from "@botops/src/types/bot-state";
import type {
  EmulatorInstance,
  ProvisionJob,
} from "@botops/src/types/emulator";
import type { HostState } from "@botops/src/types/host-state";
import { Button, cn, Input, Label, Modal, TextField } from "@heroui/react";
import { LinkSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

const FIELD_LABEL =
  "text-[10px] font-semibold uppercase tracking-[0.06em] text-muted";

// Instances are named after the number in the bot that drives them (boxswap959 → 959), so the
// host's instance list reads the same as the fleet. A bot with no trailing number keeps its name.
const emulatorNameForBot = (
  name: Bot["name"],
): EmulatorInstance["name"] | null => name.match(/(\d+)$/)?.[1] ?? null;

interface WiringDialogProps {
  host: HostState;
  instance: EmulatorInstance;
  // Every bot on the roster — the point of rewiring is to move one onto this host
  bots: BotState[];
  onClose: () => void;
  // A rename runs as a host job, so the board follows it in JobPanel like any other
  onStarted: (jobId: ProvisionJob["jobId"]) => void;
}

export function WiringDialog({
  host,
  instance,
  bots,
  onClose,
  onStarted,
}: WiringDialogProps) {
  const [botId, setBotId] = useState<Bot["id"] | null>(null);
  // Null until the operator edits it, so the field keeps following whichever bot is picked
  const [typedName, setTypedName] = useState<EmulatorInstance["name"] | null>(
    null,
  );
  const wire = useWireBot();
  const rename = useRenameEmulator();

  const bot = bots.find((candidate) => candidate.botId === botId) ?? null;
  const target = formatHostPort(host.ip, instance.stablePort);

  const suggestedName = bot ? emulatorNameForBot(bot.name) : null;
  const nextName = (typedName ?? suggestedName ?? "").trim();
  // Renaming an instance to what it is already called is a job that does nothing
  const willRename = nextName.length > 0 && nextName !== instance.name;

  return (
    <Modal.Backdrop isOpen onOpenChange={onClose} variant="blur">
      <Modal.Container
        className="w-full max-w-[480px] data-[entering=true]:animate-none"
        placement="center"
      >
        <Modal.Dialog className="animate-bo-pop rounded-lg border border-border">
          <Modal.CloseTrigger />

          <Modal.Header className="flex-row items-center gap-2.5">
            <LinkSimpleIcon className="flex-none text-accent" size={17} />
            <div className="min-w-0">
              <Modal.Heading className="font-bold text-[13.5px]">
                Wire a bot to instance {instance.index}
              </Modal.Heading>
              <p className="mt-0.5 font-mono text-[11px] text-muted">
                {host.label} · {instance.name} · {target}
              </p>
            </div>
          </Modal.Header>

          <Modal.Body className="flex flex-col gap-[13px]">
            <div className="flex flex-col gap-1">
              <span className={FIELD_LABEL}>Bot</span>
              <BotPicker
                botId={botId}
                bots={bots}
                label="Bot to rewire"
                onPick={setBotId}
              />
            </div>

            <TextField
              className="w-full"
              onChange={setTypedName}
              value={typedName ?? suggestedName ?? ""}
            >
              <Label className={FIELD_LABEL}>Emulator name</Label>
              <Input placeholder={instance.name} />
            </TextField>
            <p className="-mt-1.5 text-[10.5px] text-muted leading-[1.45]">
              {willRename
                ? `Instance ${instance.index} is renamed from ${instance.name} to ${nextName} after the rewire.`
                : "Clear this to leave the instance's name alone. It defaults to the number in the bot's name so the host list reads like the fleet."}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-md border border-border bg-surface px-[11px] py-2.5">
                <span className={FIELD_LABEL}>Wired now</span>
                <p className="mt-1 truncate font-mono text-[11px] text-muted">
                  {bot ? formatHostPort(bot.ip, bot.adbPort) : "—"}
                </p>
              </div>
              <div className="rounded-md border border-border bg-surface px-[11px] py-2.5">
                <span className={FIELD_LABEL}>Wired after this</span>
                <p className="mt-1 truncate font-mono text-[11px]">{target}</p>
              </div>
            </div>

            <p className="text-[11px] text-muted leading-[1.5]">
              Always the stable port. MuMu shuffles the port it actually binds
              on every restart, and the remap task on the host bridges the
              stable one onto it — a bot pointed at a live port breaks the next
              time its emulator comes up.
            </p>

            <p className="text-[11px] text-muted leading-[1.5]">
              The new address is written first and probed after, so a bot can be
              pointed at a host that is still being brought up. The probe below
              is what adb answered, not whether the write landed.
            </p>

            {wire.data && (
              <div
                className={cn(
                  "rounded-md border px-[11px] py-2.5 text-[11px] leading-[1.45]",
                  wire.data.probe.reachable
                    ? "border-success/45 bg-success/10 text-success"
                    : "border-warning/45 bg-warning/10 text-warning",
                )}
              >
                <span className="font-semibold">
                  {wire.data.probe.reachable
                    ? "Saved · adb answered"
                    : "Saved · adb did not answer"}
                </span>
                <p className="mt-1 text-muted">{wire.data.probe.detail}</p>
              </div>
            )}
          </Modal.Body>

          <Modal.Footer className="flex-row justify-end gap-2">
            <Button onPress={onClose} size="sm" variant="secondary">
              {wire.isSuccess ? "Done" : "Cancel"}
            </Button>
            <Button
              isDisabled={bot === null || wire.isPending || rename.isPending}
              onPress={() => {
                if (!bot) return;
                wire.mutate(
                  {
                    adbPort: instance.stablePort,
                    botId: bot.botId,
                    ip: host.ip,
                  },
                  {
                    // Only after the wiring lands: renaming an instance this bot did not get
                    // would leave the host list naming a bot that drives something else
                    onSuccess: () => {
                      if (!willRename) return;
                      rename.mutate(
                        {
                          index: instance.index,
                          ip: host.ip,
                          name: nextName,
                        },
                        { onSuccess: ({ jobId }) => onStarted(jobId) },
                      );
                    },
                  },
                );
              }}
              size="sm"
              variant="primary"
            >
              {wire.isPending ? "Saving…" : "Rewire"}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
