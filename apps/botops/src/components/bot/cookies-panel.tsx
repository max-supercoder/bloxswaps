"use client";

import type { Bot, BotCookie } from "@bloxswaps/database";
import { Panel } from "@botops/src/components/ui/panel";
import {
  useAddCookie,
  useBotCookies,
  useCheckCookie,
  useDeleteCookie,
  useUpdateCookie,
} from "@botops/src/hooks/cookies/useCookieQueries";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import { ADMIN_ONLY_TOOLTIP, isAdmin } from "@botops/src/lib/access";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { CookieCheck } from "@botops/src/types/cookie-check";
import { Button, cn, Input, TextField } from "@heroui/react";
import { PencilSimpleIcon, TrashIcon, XIcon } from "@phosphor-icons/react";
import { useState } from "react";

const FIELD_CLASS = "flex-1 font-mono text-[11px]";

// A .ROBLOSECURITY is a full account credential — masked until asked for, never logged anywhere
const mask = (cookie: BotCookie["cookie"]) =>
  `${cookie.slice(0, 6)}…${cookie.slice(-6)} · ${cookie.length} chars`;

const CHECK_LABEL: Record<CookieCheck["state"], string> = {
  valid: "Accepted",
  "wrong-account": "Wrong account",
  rejected: "Rejected",
  unknown: "Could not tell",
};

const CHECK_CLASS: Record<CookieCheck["state"], string> = {
  valid: "text-success",
  "wrong-account": "text-warning",
  rejected: "text-danger",
  unknown: "text-muted",
};

const JOIN_LABEL: Record<NonNullable<CookieCheck["join"]>["state"], string> = {
  clean: "can join",
  captcha: "captcha",
  failed: "cannot join",
};

const JOIN_CLASS: Record<NonNullable<CookieCheck["join"]>["state"], string> = {
  clean: "text-success",
  captcha: "text-warning",
  failed: "text-danger",
};

function CheckResult({ check }: { check: CookieCheck }) {
  const who =
    check.robloxUsername === null
      ? null
      : `${check.robloxUsername} · ${check.robloxUserId}`;

  return (
    <div className="flex flex-col items-end gap-0.5 text-right">
      <span
        className={cn(
          "whitespace-nowrap text-[10.5px]",
          CHECK_CLASS[check.state],
        )}
      >
        {CHECK_LABEL[check.state]}
        {check.status !== null && (
          <span className="text-muted"> · HTTP {check.status}</span>
        )}
        {who && <span className="text-muted"> · {who}</span>}
      </span>

      {check.join && (
        <span
          className={cn(
            "whitespace-nowrap text-[10.5px]",
            JOIN_CLASS[check.join.state],
          )}
        >
          {JOIN_LABEL[check.join.state]}
          {check.join.status !== null && (
            <span className="text-muted"> · HTTP {check.join.status}</span>
          )}
          {check.join.message && (
            <span className="text-muted"> · {check.join.message}</span>
          )}
        </span>
      )}

      {/* Roblox's own wording, kept verbatim — it says more than any state name we could pick */}
      {check.message && (
        <span className="max-w-[280px] text-[10px] text-muted">
          {check.message}
        </span>
      )}
    </div>
  );
}

function CookieRow({ botId, cookie }: { botId: Bot["id"]; cookie: BotCookie }) {
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState(cookie.cookie);
  const update = useUpdateCookie(botId);
  const remove = useDeleteCookie(botId);
  const check = useCheckCookie(botId);
  const openConfirm = useOverlaysStore((state) => state.openConfirm);

  const dirty = draft.trim() !== cookie.cookie;

  const confirmDelete = () =>
    openConfirm({
      title: "Delete this cookie?",
      sub: "The bot loses this identity the next time it needs one.",
      cta: "Delete cookie",
      impacts: [
        {
          text: "Nothing re-injects it — a bot left with no cookie cannot authenticate",
          severity: "danger",
        },
      ],
      onRun: () => remove.mutate(cookie.id),
    });

  return (
    <div className="flex items-center gap-1.5 border-[color-mix(in_oklab,var(--separator)_45%,transparent)] border-b px-pane py-[7px]">
      {revealed ? (
        <TextField className={FIELD_CLASS} onChange={setDraft} value={draft}>
          <Input />
        </TextField>
      ) : (
        <span className="flex-1 truncate font-mono text-[11px] text-muted">
          {mask(cookie.cookie)}
        </span>
      )}

      {check.data && <CheckResult check={check.data} />}

      <Button
        aria-label={revealed ? "Stop editing" : "Edit the cookie"}
        onPress={() => setRevealed(!revealed)}
        size="sm"
        variant="ghost"
      >
        {revealed ? <XIcon size={14} /> : <PencilSimpleIcon size={14} />}
      </Button>

      {/* Disabled while dirty — the check reads the stored value, not the edit in the box */}
      <Button
        isDisabled={check.isPending || dirty}
        onPress={() => check.mutate(cookie.id)}
        size="sm"
        variant="secondary"
      >
        {check.isPending ? "Checking…" : "Check"}
      </Button>

      <Button
        className={cn(!dirty && "opacity-40")}
        isDisabled={!dirty || update.isPending}
        onPress={() => update.mutate({ cookieId: cookie.id, cookie: draft })}
        size="sm"
        variant="secondary"
      >
        Save
      </Button>

      <Button
        aria-label="Delete this cookie"
        isDisabled={remove.isPending}
        onPress={confirmDelete}
        size="sm"
        variant="danger"
      >
        <TrashIcon size={14} />
      </Button>
    </div>
  );
}

function AddCookie({ botId }: { botId: Bot["id"] }) {
  const [value, setValue] = useState<BotCookie["cookie"]>("");
  const add = useAddCookie(botId);

  return (
    <div className="flex items-center gap-1.5 px-pane py-[9px]">
      <TextField
        aria-label="New cookie"
        className={FIELD_CLASS}
        onChange={setValue}
        value={value}
      >
        <Input placeholder="Paste a .ROBLOSECURITY value…" />
      </TextField>
      <Button
        isDisabled={value.trim().length === 0 || add.isPending}
        onPress={() =>
          add.mutate(value.trim(), { onSuccess: () => setValue("") })
        }
        size="sm"
        variant="primary"
      >
        Add
      </Button>
    </div>
  );
}

export function CookiesPanel({ botId }: { botId: Bot["id"] }) {
  const { data: operator } = useOperator();
  const admin = isAdmin(operator?.role ?? "none");
  const { data, isPending } = useBotCookies(botId, admin);

  if (!admin) {
    return (
      <Panel meta="admin only" title="Cookies">
        <p className="p-pane text-[11.5px] text-muted">{ADMIN_ONLY_TOOLTIP}</p>
      </Panel>
    );
  }

  return (
    <Panel meta={data ? `${data.length} on file` : undefined} title="Cookies">
      {isPending ? (
        <p className="p-pane text-[11.5px] text-muted">Reading the cookies…</p>
      ) : (
        <>
          {data?.length === 0 && (
            <p className="px-pane pt-[9px] text-[11.5px] text-muted">
              This bot has no cookie on file, so it cannot authenticate.
            </p>
          )}
          {data?.map((cookie) => (
            <CookieRow botId={botId} cookie={cookie} key={cookie.id} />
          ))}
          <AddCookie botId={botId} />
        </>
      )}
    </Panel>
  );
}
