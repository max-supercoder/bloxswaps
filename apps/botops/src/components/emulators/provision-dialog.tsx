"use client";

import type { Bot } from "@bloxswaps/database";
import { BotPicker } from "@botops/src/components/emulators/bot-picker";
import { FingerprintLine } from "@botops/src/components/emulators/fingerprint";
import { MAX_PROVISION_NAMES } from "@botops/src/constants/emulators";
import { useBotIdentities } from "@botops/src/hooks/bots/useBotQueries";
import { useProvisionEmulators } from "@botops/src/hooks/emulators/useEmulatorQueries";
import { pluralize } from "@botops/src/lib/format";
import type { BotState } from "@botops/src/types/bot-state";
import type {
  EmulatorFingerprint,
  EmulatorInstance,
  EmulatorInventory,
  ProvisionIdentity,
  ProvisionJob,
} from "@botops/src/types/emulator";
import type { HostState } from "@botops/src/types/host-state";
import { Button, ListBox, Modal, Select } from "@heroui/react";
import { CubeIcon, XIcon } from "@phosphor-icons/react";
import { useState } from "react";

const FIELD_LABEL =
  "text-[10px] font-semibold uppercase tracking-[0.06em] text-muted";

// An emulator is named after the digits in its bot's name — boxswap959 becomes 959. A name that
// carries no digits stands as it is; MuMu takes it either way.
const emulatorName = (name: BotState["name"]): EmulatorInstance["name"] =>
  name.replace(/\D/g, "") || name;

const deviceFingerprint = ({
  phoneBrand,
  phoneModel,
  phoneMiit,
  phoneImei,
}: ProvisionIdentity): EmulatorFingerprint => ({
  brand: phoneBrand,
  model: phoneModel,
  miit: phoneMiit,
  imei: phoneImei,
});

// One clone: the account it is cut for, the name its instance takes, and the device it will wear.
// The identity is missing for an account that has no bot_identity row — that clone cannot be cut.
interface Clone {
  bot: BotState;
  name: EmulatorInstance["name"];
  identity: ProvisionIdentity | undefined;
}

function CloneRow({ clone, onDrop }: { clone: Clone; onDrop: () => void }) {
  const { bot, identity, name } = clone;

  return (
    <div className="flex flex-col gap-1 border-separator border-b px-[11px] py-2 last:border-b-0">
      <div className="flex min-w-0 items-baseline gap-2">
        <span className="font-bold text-[12.5px]">{name}</span>
        <span className="truncate text-[10.5px] text-muted">{bot.name}</span>
        <Button
          aria-label={`Drop ${bot.name}`}
          className="ms-auto size-6"
          isIconOnly
          onPress={onDrop}
          size="sm"
          variant="ghost"
        >
          <XIcon size={12} />
        </Button>
      </div>

      {identity ? (
        <>
          <span className="font-mono text-[10.5px] text-muted">
            android_id{" "}
            <span className="text-foreground">{identity.androidId}</span>
          </span>
          <FingerprintLine fingerprint={deviceFingerprint(identity)} />
        </>
      ) : (
        <span className="text-[10.5px] text-danger leading-[1.45]">
          No device identity on file — there is nothing to stamp this clone
          with.
        </span>
      )}
    </div>
  );
}

interface ProvisionDialogProps {
  host: HostState;
  inventory: EmulatorInventory;
  // The whole roster: an account rotating onto this host is usually wired to another one right now
  bots: BotState[];
  onStarted: (jobId: ProvisionJob["jobId"]) => void;
  onClose: () => void;
}

export function ProvisionDialog({
  host,
  inventory,
  bots,
  onStarted,
  onClose,
}: ProvisionDialogProps) {
  const [botIds, setBotIds] = useState<Bot["id"][]>([]);
  const [template, setTemplate] = useState<EmulatorInstance["index"]>(
    inventory.template.index,
  );
  const {
    data: identities,
    error: identitiesError,
    isPending: readingIdentities,
  } = useBotIdentities();
  const provision = useProvisionEmulators();

  const identityByBot = new Map<Bot["id"], ProvisionIdentity>(
    (identities ?? []).map((identity) => [identity.botId, identity]),
  );

  const clones: Clone[] = botIds.flatMap((botId) => {
    const bot = bots.find((candidate) => candidate.botId === botId);
    return bot
      ? [
          {
            bot,
            name: emulatorName(bot.name),
            identity: identityByBot.get(botId),
          },
        ]
      : [];
  });

  const unstamped = clones.filter((clone) => !clone.identity);
  const names = clones.map((clone) => clone.name);
  const atCapacity = clones.length >= MAX_PROVISION_NAMES;

  const problems = [
    identitiesError &&
      `The device identities could not be read, so nothing can be provisioned: ${identitiesError.message}`,
    unstamped.length > 0 &&
      `No device identity on file for ${unstamped.map((clone) => clone.bot.name).join(", ")}. Mint one first — a clone cut without one wears whatever the index wore before it, which is another account's device.`,
    new Set(names).size !== names.length &&
      "Two clones under one name cannot be told apart afterwards.",
  ].filter((problem) => typeof problem === "string");

  const taken = clones.filter((clone) =>
    inventory.instances.some((instance) => instance.name === clone.name),
  );

  const start = () =>
    provision.mutate(
      {
        ip: host.ip,
        instances: clones.map((clone) => ({
          botId: clone.bot.botId,
          name: clone.name,
        })),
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
                Create emulators on {host.label}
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
            <div className="flex flex-col gap-1">
              <span className={FIELD_LABEL}>Accounts</span>
              {atCapacity ? (
                <p className="text-[10.5px] text-muted leading-[1.45]">
                  One job clones at most {MAX_PROVISION_NAMES} emulators. Drop
                  one to pick another.
                </p>
              ) : (
                <BotPicker
                  botId={null}
                  bots={bots.filter(
                    (candidate) => !botIds.includes(candidate.botId),
                  )}
                  label="Account to cut a clone for"
                  onPick={(botId) => setBotIds([...botIds, botId])}
                  placeholder="Type a bot name or number"
                />
              )}
            </div>
            <p className="-mt-1.5 text-[10.5px] text-muted leading-[1.45]">
              One clone per account. Each is named after the digits in its bot's
              name, and wears the device on that account's row — the operator
              never types a device in.
            </p>

            {clones.length > 0 && (
              <div className="rounded-md border border-border bg-surface">
                {clones.map((clone) => (
                  <CloneRow
                    clone={clone}
                    key={clone.bot.botId}
                    onDrop={() =>
                      setBotIds(botIds.filter((id) => id !== clone.bot.botId))
                    }
                  />
                ))}
              </div>
            )}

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
            <p className="-mt-1.5 text-[10.5px] text-muted leading-[1.45]">
              The Template is only what a clone is cut from. Its fingerprint is
              overwritten with the account's before the clone ever boots.
            </p>

            <div className="flex flex-col gap-1.5 rounded-md border border-border bg-surface px-[11px] py-2.5">
              <span className={FIELD_LABEL}>What this does</span>
              <p className="text-[11px] text-muted leading-[1.5]">
                Nothing is wired up: no bot row is changed, no cookie is
                attached and nothing is enabled. The job hands back an index, a
                stable adb port and a fingerprint — you wire the bot yourself.
              </p>
              <p className="text-[11px] text-muted leading-[1.5]">
                Each clone boots on this host and takes its share of the GPU,
                VRAM and CPU the bots already there are using.
              </p>
              <p className="text-[11px] text-muted leading-[1.5]">
                The fingerprint is a hard gate — a clone that will not wear its
                account's device is left shut down and reported as a mismatch,
                never as ready.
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
                {taken.map((clone) => clone.name).join(", ")} already names an
                instance on this host. MuMu allows it, and nothing downstream
                will tell the two apart.
              </p>
            )}
          </Modal.Body>

          <Modal.Footer className="flex-row items-center justify-end gap-2">
            <span className="me-auto text-[11px] text-muted">
              {readingIdentities
                ? "Reading the accounts' devices…"
                : clones.length === 0
                  ? "Nothing to clone yet"
                  : `${pluralize(clones.length, "clone")} from index ${template}`}
            </span>
            <Button onPress={onClose} size="sm" variant="secondary">
              Cancel
            </Button>
            <Button
              isDisabled={
                clones.length === 0 ||
                problems.length > 0 ||
                readingIdentities ||
                provision.isPending
              }
              onPress={start}
              size="sm"
              variant="primary"
            >
              {provision.isPending ? "Starting…" : "Create"}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
