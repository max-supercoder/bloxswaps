"use client";

import type { Bot } from "@bloxswaps/database";
import { useRenameEmulator } from "@botops/src/hooks/emulators/useEmulatorQueries";
import type { BotState } from "@botops/src/types/bot-state";
import type {
  EmulatorInstance,
  ProvisionJob,
} from "@botops/src/types/emulator";
import type { HostState } from "@botops/src/types/host-state";
import {
  Button,
  Input,
  Label,
  ListBox,
  Modal,
  Select,
  TextField,
} from "@heroui/react";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

const FIELD_LABEL =
  "text-[10px] font-semibold uppercase tracking-[0.06em] text-muted";

// boxswap959 → 959. The emulator carries the bot's number and nothing else.
const emulatorNameFor = (name: Bot["name"]) => name.replace(/\D/g, "");

interface RenameDialogProps {
  host: HostState;
  instance: EmulatorInstance;
  bots: BotState[];
  onStarted: (jobId: ProvisionJob["jobId"]) => void;
  onClose: () => void;
}

export function RenameDialog({
  host,
  instance,
  bots,
  onStarted,
  onClose,
}: RenameDialogProps) {
  const [botId, setBotId] = useState<Bot["id"] | null>(null);
  const [name, setName] = useState(instance.name);
  const rename = useRenameEmulator();

  const ordered = [...bots].sort((left, right) =>
    left.name.localeCompare(right.name),
  );

  const pickBot = (nextBotId: Bot["id"]) => {
    setBotId(nextBotId);
    const bot = bots.find((candidate) => candidate.botId === nextBotId);
    if (bot) setName(emulatorNameFor(bot.name));
  };

  const start = () =>
    rename.mutate(
      { index: instance.index, ip: host.ip, name: name.trim() },
      {
        onSuccess: ({ jobId }) => {
          onStarted(jobId);
          onClose();
        },
      },
    );

  return (
    <Modal.Backdrop isOpen onOpenChange={onClose} variant="blur">
      <Modal.Container
        className="w-full max-w-[460px] data-[entering=true]:animate-none"
        placement="center"
      >
        <Modal.Dialog className="animate-bo-pop rounded-lg border border-border">
          <Modal.CloseTrigger />

          <Modal.Header className="flex-row items-center gap-2.5">
            <PencilSimpleIcon className="flex-none text-accent" size={17} />
            <div className="min-w-0">
              <Modal.Heading className="font-bold text-[13.5px]">
                Rename instance {instance.index}
              </Modal.Heading>
              <p className="mt-0.5 font-mono text-[11px] text-muted">
                {host.label} · {instance.name} · adb {instance.stablePort}
              </p>
            </div>
          </Modal.Header>

          <Modal.Body className="flex flex-col gap-[13px]">
            <div className="flex flex-col gap-1">
              <span className={FIELD_LABEL}>Take the number from</span>
              <Select
                aria-label="Bot whose number the emulator takes"
                className="w-full"
                onChange={(key) => {
                  const selected = Array.isArray(key) ? key[0] : key;
                  if (selected !== null && selected !== undefined) {
                    pickBot(String(selected));
                  }
                }}
                placeholder="Pick a bot"
                value={botId ?? ""}
              >
                <Select.Trigger className="h-9">
                  <Select.Value className="text-[11.5px]" />
                  <Select.Indicator className="text-muted" />
                </Select.Trigger>
                <Select.Popover className="rounded-md border border-border bg-overlay">
                  <ListBox>
                    {ordered.map((bot) => (
                      <ListBox.Item
                        id={bot.botId}
                        key={bot.botId}
                        textValue={bot.name}
                      >
                        {bot.name}
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            </div>

            <TextField className="w-full" onChange={setName} value={name}>
              <Label className={FIELD_LABEL}>Emulator name</Label>
              <Input placeholder="959" />
            </TextField>

            <p className="text-[11px] text-muted leading-[1.5]">
              The name is a label on the host and nothing else. A bot reaches
              its emulator by ip and adb port, so renaming one never moves a bot
              — use Wire a bot for that.
            </p>
          </Modal.Body>

          <Modal.Footer className="flex-row justify-end gap-2">
            <Button onPress={onClose} size="sm" variant="secondary">
              Cancel
            </Button>
            <Button
              isDisabled={name.trim().length === 0 || rename.isPending}
              onPress={start}
              size="sm"
              variant="primary"
            >
              {rename.isPending ? "Starting…" : "Rename"}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
