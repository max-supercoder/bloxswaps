"use client";

import type { Bot, BotCookie } from "@bloxswaps/database";
import { HOST_IP_PATTERN } from "@botops/src/constants/emulators";
import { useCreateBot } from "@botops/src/hooks/bots/useBotMutations";
import { pluralize } from "@botops/src/lib/format";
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
import { UserPlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

const FIELD_LABEL =
  "text-[10px] font-semibold uppercase tracking-[0.06em] text-muted";

// "new" is not an ip, so it can never collide with a real host row in the Select
const ADD_NEW_HOST = "new";

// Every branch is a 400 from the create route; saying so here beats sending it to find out.
const collectCreateProblems = ({
  adbPort,
  cookie,
  hostKey,
  isNewHost,
  newHostIp,
  rawAdbPort,
}: {
  adbPort: NonNullable<Bot["adbPort"]>;
  cookie: BotCookie["cookie"];
  hostKey: string;
  isNewHost: boolean;
  newHostIp: Bot["ip"];
  rawAdbPort: string;
}): string[] => {
  const problems: string[] = [];

  if (cookie.length === 0) {
    problems.push(
      "A cookie is required — the account's identity comes from it.",
    );
  }

  if (hostKey.length === 0) problems.push("Pick a host, or add a new one.");

  if (isNewHost) {
    if (newHostIp.length === 0) {
      problems.push("Type the new host's ip.");
    } else if (!HOST_IP_PATTERN.test(newHostIp)) {
      problems.push("That is not an IPv4 address.");
    }
  }

  if (rawAdbPort.length === 0) {
    problems.push("An adb port is required — read it off the instance table.");
  } else if (!/^\d+$/.test(rawAdbPort.trim())) {
    problems.push("The adb port must be a whole number.");
  } else if (adbPort < 1024 || adbPort > 65535) {
    problems.push("The adb port must be between 1024 and 65535.");
  }

  return problems;
};

interface CreateBotDialogProps {
  // Every host on the roster — the dropdown is how a new bot lands on an existing one
  hosts: HostState[];
  // The host the operator was looking at when they opened the dialog
  initialIp?: Bot["ip"];
  onClose: () => void;
}

export function CreateBotDialog({
  hosts,
  initialIp,
  onClose,
}: CreateBotDialogProps) {
  const [hostKey, setHostKey] = useState(initialIp ?? "");
  const [rawNewIp, setRawNewIp] = useState("");
  const [rawCookie, setRawCookie] = useState("");
  const [rawAdbPort, setRawAdbPort] = useState("");
  const [rawPlaceId, setRawPlaceId] = useState("");
  const [rawLinkCode, setRawLinkCode] = useState("");
  const create = useCreateBot();

  const isNewHost = hostKey === ADD_NEW_HOST;
  const ip = isNewHost ? rawNewIp.trim() : hostKey.trim();
  const adbPort = Number.parseInt(rawAdbPort, 10);
  const cookie = rawCookie.trim();
  const placeId = rawPlaceId.trim();
  const linkCode = rawLinkCode.trim();
  const chosenHost = hosts.find((host) => host.ip === hostKey);

  const problems = collectCreateProblems({
    adbPort,
    cookie,
    hostKey,
    isNewHost,
    newHostIp: rawNewIp.trim(),
    rawAdbPort,
  });

  const canSubmit = problems.length === 0 && !create.isPending;

  const submit = () => {
    if (!canSubmit || !ip) return;
    create.mutate(
      {
        cookie,
        ip,
        adbPort,
        placeId: placeId.length > 0 ? placeId : null,
        linkCode: linkCode.length > 0 ? linkCode : null,
      },
      { onSuccess: onClose },
    );
  };

  const hostSentence = isNewHost
    ? "Only the ip is added here — the host appears on the roster the moment its first bot is created on it."
    : chosenHost
      ? "The bot lands on this host and the bot service reaches it over adb on the stable port."
      : "Pick an existing host, or add one by ip.";

  return (
    <Modal.Backdrop isOpen onOpenChange={onClose} variant="blur">
      <Modal.Container
        className="w-full max-w-[520px] data-[entering=true]:animate-none"
        placement="center"
      >
        <Modal.Dialog className="animate-bo-pop rounded-lg border border-border">
          <Modal.CloseTrigger />

          <Modal.Header className="flex-row items-center gap-2.5">
            <UserPlusIcon className="flex-none text-accent" size={17} />
            <div className="min-w-0">
              <Modal.Heading className="font-bold text-[13.5px]">
                Create bot
              </Modal.Heading>
              <p className="mt-0.5 font-mono text-[11px] text-muted">
                {pluralize(hosts.length, "host")} on the roster
              </p>
            </div>
          </Modal.Header>

          <Modal.Body className="flex flex-col gap-[13px]">
            <TextField
              className="w-full"
              onChange={setRawCookie}
              value={rawCookie}
            >
              <Label className={FIELD_LABEL}>Cookie</Label>
              <Input type="password" placeholder=".ROBLOSECURITY" />
            </TextField>
            <p className="-mt-1.5 text-[10.5px] text-muted leading-[1.45]">
              The account's id becomes the bot's row id and its username becomes
              the bot's name — nothing else about its identity is typed in.
            </p>

            <div className="flex flex-col gap-1">
              <span className={FIELD_LABEL}>Host</span>
              <Select
                aria-label="Emulator host for the new bot"
                className="w-full"
                onChange={(key) => {
                  const selected = Array.isArray(key) ? key[0] : key;
                  if (selected !== null && selected !== undefined)
                    setHostKey(String(selected));
                }}
                value={hostKey}
              >
                <Select.Trigger className="h-9">
                  <Select.Value className="text-[11.5px]" />
                  <Select.Indicator className="text-muted" />
                </Select.Trigger>
                <Select.Popover className="rounded-md border border-border bg-overlay">
                  <ListBox>
                    {hosts.map((host) => (
                      <ListBox.Item
                        id={host.ip}
                        key={host.ip}
                        textValue={`${host.label} ${host.ip}`}
                      >
                        <span className="truncate">{host.label}</span>
                        <span className="ms-1.5 font-mono text-[10.5px] text-muted">
                          {host.ip}
                        </span>
                      </ListBox.Item>
                    ))}
                    <ListBox.Item id={ADD_NEW_HOST} textValue="Add a new host">
                      <span className="font-semibold">Add a new host…</span>
                    </ListBox.Item>
                  </ListBox>
                </Select.Popover>
              </Select>
            </div>

            {isNewHost && (
              <TextField
                className="w-full"
                onChange={setRawNewIp}
                value={rawNewIp}
              >
                <Label className={FIELD_LABEL}>New host ip</Label>
                <Input placeholder="203.0.113.10" />
              </TextField>
            )}
            <p className="-mt-1.5 text-[10.5px] text-muted leading-[1.45]">
              {hostSentence}
            </p>

            <TextField
              className="w-full"
              onChange={setRawAdbPort}
              value={rawAdbPort}
            >
              <Label className={FIELD_LABEL}>Adb port</Label>
              <Input inputMode="numeric" placeholder="16384 + 32 × index" />
            </TextField>
            <p className="-mt-1.5 text-[10.5px] text-muted leading-[1.45]">
              The stable port of the instance this bot drives — the instance
              table shows it per index.
            </p>

            <div className="flex flex-col gap-1.5 rounded-md border border-border bg-surface px-[11px] py-2.5">
              <span className={FIELD_LABEL}>More (optional)</span>
              <div className="grid grid-cols-[1fr_1fr] gap-2.5">
                <TextField
                  className="w-full"
                  onChange={setRawPlaceId}
                  value={rawPlaceId}
                >
                  <Label className={FIELD_LABEL}>Place id</Label>
                  <Input placeholder="e.g. 123456" />
                </TextField>
                <TextField
                  className="w-full"
                  onChange={setRawLinkCode}
                  value={rawLinkCode}
                >
                  <Label className={FIELD_LABEL}>Link code</Label>
                  <Input placeholder="e.g. ABC123" />
                </TextField>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 rounded-md border border-border bg-surface px-[11px] py-2.5">
              <span className={FIELD_LABEL}>What this does</span>
              <p className="text-[11px] text-muted leading-[1.5]">
                The cookie is checked against Roblox through our proxy, then the
                bot lands disabled on this host and port with the cookie as its
                first row. adb is probed after the write, so a host still coming
                up reports "did not answer" without undoing the create.
              </p>
              <p className="text-[11px] text-muted leading-[1.5]">
                Flip it on in the fleet once the emulator is actually ready — a
                bot enabled before then just burns the reconnect loop.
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
          </Modal.Body>

          <Modal.Footer className="flex-row items-center justify-end gap-2">
            <span className="me-auto text-[11px] text-muted">
              {hostKey.length === 0
                ? "No host chosen"
                : isNewHost
                  ? `New host ${rawNewIp.trim() || "…"}${
                      rawAdbPort.length > 0 ? ` · adb :${adbPort}` : ""
                    }`
                  : chosenHost
                    ? `${chosenHost.label}${
                        rawAdbPort.length > 0 ? ` · adb :${adbPort}` : ""
                      }`
                    : "No host chosen"}
            </span>
            <Button onPress={onClose} size="sm" variant="secondary">
              Cancel
            </Button>
            <Button
              isDisabled={!canSubmit}
              onPress={submit}
              size="sm"
              variant="primary"
            >
              {create.isPending ? "Creating…" : "Create"}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
