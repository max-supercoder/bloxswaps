"use client";

import { MM2_PLACE_ID } from "@bloxswaps/common";
import type { Bot, BotCookie } from "@bloxswaps/database";
import { HOST_IP_PATTERN } from "@botops/src/constants/emulators";
import {
  useCheckCookie,
  useCreateBot,
} from "@botops/src/hooks/bots/useBotMutations";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { pluralize } from "@botops/src/lib/format";
import type { CookiePreview } from "@botops/src/types/cookie-check";
import type { HostState } from "@botops/src/types/host-state";
import {
  Button,
  Checkbox,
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

const NOTE = "-mt-1.5 text-[10.5px] text-muted leading-[1.45]";

// "new" is not an ip, so it can never collide with a real host row in the Select
const ADD_NEW_HOST = "new";

// Every branch is a 400 from the create route; saying so here beats sending it to find out.
const collectCreateProblems = ({
  adbPort,
  cookie,
  hostKey,
  newHostIp,
  preview,
  rawAdbPort,
}: {
  adbPort: NonNullable<Bot["adbPort"]>;
  cookie: BotCookie["cookie"];
  hostKey: Bot["ip"] | typeof ADD_NEW_HOST | null;
  newHostIp: Bot["ip"];
  preview: CookiePreview | undefined;
  rawAdbPort: string;
}): string[] => {
  const problems: string[] = [];

  if (cookie.length === 0) {
    problems.push(
      "A cookie is required — the account's identity comes from it.",
    );
  }

  if (preview?.state === "rejected") {
    problems.push(
      "Roblox refused that cookie, so there is no account to register.",
    );
  }

  if (preview?.existingBotId) {
    problems.push(
      `${preview.robloxUsername} is already on the roster as bot ${preview.existingBotId}.`,
    );
  }

  if (hostKey === null) problems.push("Pick a host, or add a new one.");

  if (hostKey === ADD_NEW_HOST) {
    if (newHostIp.length === 0) {
      problems.push("Type the new host's ip.");
    } else if (!HOST_IP_PATTERN.test(newHostIp)) {
      problems.push("That is not an IPv4 address.");
    }
  }

  // Blank is allowed — a bot can be registered before its emulator exists
  if (rawAdbPort.length > 0) {
    if (!/^\d+$/.test(rawAdbPort.trim())) {
      problems.push("The adb port must be a whole number.");
    } else if (adbPort < 1024 || adbPort > 65535) {
      problems.push("The adb port must be between 1024 and 65535.");
    }
  }

  return problems;
};

function CookieVerdict({
  error,
  isPending,
  preview,
}: {
  error: Error | null;
  isPending: boolean;
  preview: CookiePreview | undefined;
}) {
  if (isPending) {
    return (
      <p className={NOTE}>
        <span className="animate-pulse">Checking the cookie with Roblox…</span>
      </p>
    );
  }

  if (error) {
    return (
      <p className="-mt-1.5 text-[10.5px] text-warning leading-[1.45]">
        The check could not be made: {error.message}
      </p>
    );
  }

  if (!preview) {
    return (
      <p className={NOTE}>
        The account's id becomes the bot's row id and its username becomes the
        bot's name — nothing else about its identity is typed in.
      </p>
    );
  }

  if (preview.state === "valid") {
    return (
      <p className="-mt-1.5 text-[10.5px] leading-[1.45]">
        <span
          className={preview.existingBotId ? "text-danger" : "text-success"}
        >
          {preview.robloxUsername}
        </span>
        <span className="ms-1.5 font-mono text-muted">
          {preview.robloxUserId}
        </span>
        {preview.existingBotId ? (
          <span className="ms-1.5 text-danger">is already a bot</span>
        ) : null}
      </p>
    );
  }

  return (
    <p
      className={
        preview.state === "rejected"
          ? "-mt-1.5 text-[10.5px] text-danger leading-[1.45]"
          : "-mt-1.5 text-[10.5px] text-warning leading-[1.45]"
      }
    >
      {preview.state === "rejected"
        ? "Roblox refused this cookie"
        : "Roblox did not answer clearly, so this says nothing about the cookie"}
      {preview.message ? ` — ${preview.message}` : ""}
    </p>
  );
}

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
  const [hostKey, setHostKey] = useState<
    Bot["ip"] | typeof ADD_NEW_HOST | null
  >(initialIp ?? null);
  const [rawNewIp, setRawNewIp] = useState("");
  const [rawCookie, setRawCookie] = useState("");
  const [rawAdbPort, setRawAdbPort] = useState("");
  const [rawPlaceId, setRawPlaceId] = useState("");
  const [lobbyOwner, setLobbyOwner] = useState<Bot["lobbyOwner"]>(true);
  const create = useCreateBot();
  const check = useCheckCookie();
  const { data: fleet } = useFleet();

  const isNewHost = hostKey === ADD_NEW_HOST;
  const ip = (isNewHost ? rawNewIp : (hostKey ?? "")).trim();
  const adbPort = Number.parseInt(rawAdbPort, 10);
  const cookie = rawCookie.trim();
  const placeId = rawPlaceId.trim();
  const chosenHost = hosts.find((host) => host.ip === hostKey);

  const problems = collectCreateProblems({
    adbPort,
    cookie,
    hostKey,
    newHostIp: rawNewIp.trim(),
    preview: check.data,
    rawAdbPort,
  });

  // The create takes the port off whoever holds it, so name them before the operator commits
  const collision =
    ip.length > 0 && Number.isFinite(adbPort)
      ? fleet?.bots.find((bot) => bot.ip === ip && bot.adbPort === adbPort)
      : undefined;

  // A check in flight is about to answer the one question that decides this create, so submitting
  // through it would race the verdict. A cookie never checked is fine — the route resolves it too.
  const canSubmit =
    problems.length === 0 && !check.isPending && !create.isPending;

  const runCookieCheck = () => {
    const value = rawCookie.trim();
    if (value.length === 0) return;
    // Re-checking the same string would only replay the same answer
    if (check.data && check.variables === value) return;
    check.mutate(value);
  };

  const submit = () => {
    if (!canSubmit || !ip) return;
    create.mutate(
      {
        cookie,
        ip,
        adbPort: rawAdbPort.trim().length > 0 ? adbPort : null,
        placeId: placeId.length > 0 ? placeId : undefined,
        lobbyOwner,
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
              onChange={(value) => {
                setRawCookie(value);
                // Drop the old verdict the moment the credential it described changes
                if (check.data || check.error) check.reset();
              }}
              value={rawCookie}
            >
              <Label className={FIELD_LABEL}>Cookie</Label>
              <Input
                onBlur={runCookieCheck}
                placeholder=".ROBLOSECURITY"
                type="password"
              />
            </TextField>
            <CookieVerdict
              error={check.error}
              isPending={check.isPending}
              preview={check.data}
            />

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
            <p className={NOTE}>{hostSentence}</p>

            <TextField
              className="w-full"
              onChange={setRawAdbPort}
              value={rawAdbPort}
            >
              <Label className={FIELD_LABEL}>Adb port (optional)</Label>
              <Input inputMode="numeric" placeholder="16384 + 32 × index" />
            </TextField>
            {collision ? (
              <p className="-mt-1.5 text-[10.5px] text-warning leading-[1.45]">
                {collision.name} already drives this port. Creating this bot
                takes it, and {collision.name} is left without an emulator.
              </p>
            ) : (
              <p className={NOTE}>
                The stable port of the instance this bot drives — the instance
                table shows it per index. Leave it blank to register the bot
                before its emulator exists.
              </p>
            )}

            <TextField
              className="w-full"
              onChange={setRawPlaceId}
              value={rawPlaceId}
            >
              <Label className={FIELD_LABEL}>Place id (optional)</Label>
              <Input inputMode="numeric" placeholder={MM2_PLACE_ID} />
            </TextField>
            <p className={NOTE}>
              Defaults to MM2 ({MM2_PLACE_ID}), the place the whole fleet runs.
            </p>

            <Checkbox
              className="gap-2"
              isSelected={lobbyOwner}
              onChange={setLobbyOwner}
            >
              <Checkbox.Control className="size-[13px] rounded-[3px]">
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Checkbox.Content>
                <span className={FIELD_LABEL}>Lobby owner</span>
              </Checkbox.Content>
            </Checkbox>
            <p className={NOTE}>
              A lobby owner hosts the lobby traders are sent to, so it takes
              their friend requests and its VIP server is re-checked on every
              reconnect. Uncheck it for a bot that only trades.
            </p>

            <div className="flex flex-col gap-1.5 rounded-md border border-border bg-surface px-[11px] py-2.5">
              <span className={FIELD_LABEL}>What this does</span>
              <p className="text-[11px] text-muted leading-[1.5]">
                The cookie is checked against Roblox through our proxy and the
                link code is read off the account's own VIP server — if that
                server is not joinable it is reset first, so no bot is created
                around a code that cannot be entered.
              </p>
              <p className="text-[11px] text-muted leading-[1.5]">
                The bot then lands disabled on this host with the cookie as its
                first row. Flip it on in the fleet once the emulator is actually
                ready — a bot enabled before then just burns the reconnect loop.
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
              {hostKey === null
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
