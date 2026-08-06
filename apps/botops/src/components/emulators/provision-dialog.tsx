"use client";

import {
  ANDROID_ID_PATTERN,
  EMULATOR_NAME_PATTERN,
  MAX_PROVISION_NAMES,
} from "@botops/src/constants/emulators";
import { useProvisionEmulators } from "@botops/src/hooks/emulators/useEmulatorQueries";
import { pluralize } from "@botops/src/lib/format";
import type {
  EmulatorInstance,
  EmulatorInventory,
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
import { CubeIcon } from "@phosphor-icons/react";
import { useState } from "react";

const FIELD_LABEL =
  "text-[10px] font-semibold uppercase tracking-[0.06em] text-muted";

// One name per clone, in the order they are cloned — a trailing comma or a stray space is not a name
const parseNames = (raw: string) =>
  raw
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);

interface ProvisionDialogProps {
  host: HostState;
  inventory: EmulatorInventory;
  onStarted: (jobId: ProvisionJob["jobId"]) => void;
  onClose: () => void;
}

export function ProvisionDialog({
  host,
  inventory,
  onStarted,
  onClose,
}: ProvisionDialogProps) {
  const [rawNames, setRawNames] = useState("");
  const [rawAndroidId, setRawAndroidId] = useState("");
  const [template, setTemplate] = useState<EmulatorInstance["index"]>(
    inventory.template.index,
  );
  const provision = useProvisionEmulators();

  const names = parseNames(rawNames);
  const androidId = rawAndroidId.trim();

  // Every one of these is a 400 from the route; saying so here beats sending it to find out
  const problems = [
    names.length > MAX_PROVISION_NAMES &&
      `One job clones at most ${MAX_PROVISION_NAMES} emulators.`,
    names.some((name) => !EMULATOR_NAME_PATTERN.test(name)) &&
      "A name may only hold letters, digits, dashes and underscores.",
    new Set(names).size !== names.length &&
      "Two clones under one name cannot be told apart afterwards.",
    androidId.length > 0 &&
      !ANDROID_ID_PATTERN.test(androidId) &&
      "An android_id is 16 lowercase hex digits.",
  ].filter((problem) => typeof problem === "string");

  const taken = names.filter((name) =>
    inventory.instances.some((instance) => instance.name === name),
  );

  const start = () =>
    provision.mutate(
      {
        androidId: androidId || undefined,
        ip: host.ip,
        names,
        template,
      },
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
        className="w-full max-w-[520px] data-[entering=true]:animate-none"
        placement="center"
      >
        <Modal.Dialog className="animate-bo-pop rounded-lg border border-border">
          <Modal.CloseTrigger />

          <Modal.Header className="flex-row items-center gap-2.5">
            <CubeIcon className="flex-none text-accent" size={17} />
            <div className="min-w-0">
              <Modal.Heading className="font-bold text-[13.5px]">
                Provision emulators on {host.label}
              </Modal.Heading>
              <p className="mt-0.5 font-mono text-[11px] text-muted">
                {host.ip} ·{" "}
                {inventory.nextFreeIndex === null
                  ? `every index up to ${inventory.maxIndex} is taken`
                  : `next free index ${inventory.nextFreeIndex}`}
              </p>
            </div>
          </Modal.Header>

          <Modal.Body className="flex flex-col gap-[13px]">
            <TextField
              className="w-full"
              onChange={setRawNames}
              value={rawNames}
            >
              <Label className={FIELD_LABEL}>Names</Label>
              <Input placeholder="959, 960, 961" />
            </TextField>
            <p className="-mt-1.5 text-[10.5px] text-muted leading-[1.45]">
              One per clone, comma separated. An emulator is named after the
              digits in its bot's name — boxswap959 becomes 959.
            </p>

            <div className="grid grid-cols-[1fr_140px] gap-2.5">
              <TextField
                className="w-full"
                onChange={setRawAndroidId}
                value={rawAndroidId}
              >
                <Label className={FIELD_LABEL}>android_id</Label>
                <Input placeholder="Read it off this host" />
              </TextField>

              <div className="flex flex-col gap-1">
                <span className={FIELD_LABEL}>Clone from</span>
                <Select
                  aria-label="Instance to clone from"
                  className="w-full"
                  onChange={(key) => {
                    const selected = Array.isArray(key) ? key[0] : key;
                    const index = Number.parseInt(String(selected), 10);
                    if (Number.isInteger(index)) setTemplate(index);
                  }}
                  value={String(template)}
                >
                  <Select.Trigger className="h-9">
                    <Select.Value className="text-[11.5px]" />
                    <Select.Indicator className="text-muted" />
                  </Select.Trigger>
                  <Select.Popover className="rounded-md border border-border bg-overlay">
                    <ListBox>
                      {inventory.instances.map((instance) => (
                        <ListBox.Item
                          id={String(instance.index)}
                          key={instance.index}
                          textValue={`${instance.index} — ${instance.name}`}
                        >
                          {instance.index} — {instance.name}
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>
              </div>
            </div>

            <p className="text-[10.5px] text-muted leading-[1.45]">
              Left blank, the host reads android_id off an instance it has
              already booted. That value is per host, and the executor breaks on
              the wrong one.
            </p>

            <div className="flex flex-col gap-1.5 rounded-md border border-border bg-surface px-[11px] py-2.5">
              <span className={FIELD_LABEL}>What this does</span>
              <p className="text-[11px] text-muted leading-[1.5]">
                Nothing is wired up: no bot row is created, no cookie is
                attached and nothing is enabled. The job hands back an index, a
                stable adb port and a fingerprint — you wire the bot yourself.
              </p>
              <p className="text-[11px] text-muted leading-[1.5]">
                Each clone boots on this host and takes its share of the GPU,
                VRAM and CPU the bots already there are using.
              </p>
              <p className="text-[11px] text-muted leading-[1.5]">
                The fingerprint is a hard gate — a clone that will not wear the
                Template's is left shut down and reported as a mismatch, never
                as ready.
              </p>
            </div>

            {problems.map((problem) => (
              <p
                className="text-[11px] text-danger leading-[1.45]"
                key={problem}
              >
                {problem}
              </p>
            ))}

            {taken.length > 0 && (
              <p className="text-[11px] text-warning leading-[1.45]">
                {taken.join(", ")} already names an instance on this host. MuMu
                allows it, and nothing downstream will tell the two apart.
              </p>
            )}
          </Modal.Body>

          <Modal.Footer className="flex-row items-center justify-end gap-2">
            <span className="me-auto text-[11px] text-muted">
              {names.length === 0
                ? "Nothing to clone yet"
                : `${pluralize(names.length, "clone")} from index ${template}`}
            </span>
            <Button onPress={onClose} size="sm" variant="secondary">
              Cancel
            </Button>
            <Button
              isDisabled={
                names.length === 0 || problems.length > 0 || provision.isPending
              }
              onPress={start}
              size="sm"
              variant="primary"
            >
              {provision.isPending ? "Starting…" : "Provision"}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
