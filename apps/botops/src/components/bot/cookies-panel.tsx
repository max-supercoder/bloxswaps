"use client";

import type { Bot, BotCookie } from "@bloxswaps/database";
import { Panel } from "@botops/src/components/ui/panel";
import { useCaptchaSolve } from "@botops/src/hooks/cookies/useCaptchaSolve";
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
import type {
  CaptchaSolve,
  CaptchaSolveHandle,
} from "@botops/src/types/captcha-solve";
import type { CookieCheck } from "@botops/src/types/cookie-check";
import { Button, cn, Input, TextField } from "@heroui/react";
import {
  CircleNotchIcon,
  PencilSimpleIcon,
  TrashIcon,
  XIcon,
} from "@phosphor-icons/react";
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

const SOLVE_LABEL: Record<CaptchaSolve["state"], string> = {
  running: "Solving",
  solved: "Solved",
  // NegTVN cleared the job and our re-probe still could not get in — the probe line says why
  "not-solved": "NegTVN cleared it, we could not confirm",
  // NegTVN ended the job without clearing it; its own status word says which ending
  failed: "NegTVN did not solve it",
};

const SOLVE_CLASS: Record<CaptchaSolve["state"], string> = {
  running: "text-accent",
  solved: "text-success",
  "not-solved": "text-warning",
  failed: "text-danger",
};

// NegTVN bills in centipoints — the unit its balance comes back in, and the one its alerts quote
const points = (cp: NonNullable<CaptchaSolveHandle["balanceCp"]>) =>
  `${(cp / 100).toFixed(2)} points`;

// The line before anything has been read back. A job in flight is not the same as no job at all.
const waitingLine = (started: boolean) =>
  started
    ? "Waiting for NegTVN's first word on this job."
    : "Roblox blocks this account at game join behind a captcha.";

/**
 * Offered only against a check that came back `captcha`: solving is the one thing that clears that
 * state, it costs money, and nothing else the probe can report is fixed by paying for a solve.
 */
function SolveCaptcha({
  blocked,
  botId,
  cookieId,
}: {
  blocked: boolean;
  botId: Bot["id"];
  cookieId: BotCookie["id"];
}) {
  const { start, job, gone } = useCaptchaSolve(botId, cookieId);
  const openConfirm = useOverlaysStore((state) => state.openConfirm);

  // Survives a re-check that no longer says captcha, so a paid solve is still followed to its end
  if (!blocked && !start.data) return null;

  const solve = job.data;
  // A job that settled without clearing can be paid for again, and so can one that went out of
  // reach; a solved one has nothing left to buy
  const retryable =
    gone ||
    (solve !== undefined &&
      solve.state !== "running" &&
      solve.state !== "solved");

  const confirmSolve = () =>
    openConfirm({
      title: "Solve this account's captcha?",
      sub: "NegTVN clears the challenge on Roblox's side. It runs for minutes, and only this tab advances it.",
      cta: "Solve captcha",
      impacts: [
        {
          text: "The solve is charged to the NegTVN balance whether or not the account comes back clean",
          severity: "warn",
        },
        {
          text: "The cookie is handed to NegTVN — they redeem the challenge themselves, we never hold a token",
          severity: "warn",
        },
      ],
      onRun: () => start.mutate(),
    });

  return (
    <div className="flex items-center gap-2 bg-warning/8 px-pane py-[7px]">
      <div className="flex flex-1 flex-col gap-0.5">
        {/* A start in flight has not repointed the poll yet, so everything on screen is the job
            being replaced — show none of it rather than let a settled one stand for the new one */}
        {start.isPending ? (
          <span className="text-[10.5px] text-muted">
            Handing the cookie to NegTVN…
          </span>
        ) : (
          <>
            {solve ? (
              <span className={cn("text-[10.5px]", SOLVE_CLASS[solve.state])}>
                {solve.state === "running" && (
                  <CircleNotchIcon
                    aria-hidden
                    className="me-1 inline animate-bo-spin"
                    size={11}
                  />
                )}
                {SOLVE_LABEL[solve.state]}
                {/* NegTVN's own status word and reason, not our reading of them */}
                {solve.status && (
                  <span className="text-muted"> · {solve.status}</span>
                )}
                {solve.detail && (
                  <span className="text-muted"> · {solve.detail}</span>
                )}
              </span>
            ) : (
              <span className="text-[10.5px] text-muted">
                {waitingLine(start.data !== undefined)}
              </span>
            )}

            {/* The poll is the job's engine, so say when one did not land rather than show a
                stale line */}
            {job.error && (
              <span className="text-[10.5px] text-danger">
                Last poll failed · {job.error.message}
              </span>
            )}

            {/* Our own join probe, made after NegTVN called it done — their success is not the
                outcome */}
            {solve?.join && (
              <span
                className={cn("text-[10.5px]", JOIN_CLASS[solve.join.state])}
              >
                re-probed · {JOIN_LABEL[solve.join.state]}
                {solve.join.status !== null && (
                  <span className="text-muted">
                    {" "}
                    · HTTP {solve.join.status}
                  </span>
                )}
                {/* On not-solved this is the only field carrying why the confirmation failed */}
                {solve.join.message && (
                  <span className="text-muted"> · {solve.join.message}</span>
                )}
              </span>
            )}

            {start.data && (
              <span className="font-mono text-[10px] text-muted">
                job {start.data.jobId}
                {start.data.balanceCp !== null &&
                  ` · ${points(start.data.balanceCp)} left`}
                {/* null is NegTVN not saying, which is not the same as it telling us it refunded */}
                {start.data.queued === false &&
                  " · not queued — NegTVN refunded it"}
              </span>
            )}
          </>
        )}
      </div>

      {(!start.data || retryable) && (
        <Button
          isDisabled={start.isPending}
          onPress={confirmSolve}
          size="sm"
          variant="secondary"
        >
          {start.data ? "Solve again" : "Solve captcha"}
        </Button>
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
    <div className="border-[color-mix(in_oklab,var(--separator)_45%,transparent)] border-b">
      <div className="flex items-center gap-1.5 px-pane py-[7px]">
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

      <SolveCaptcha
        blocked={check.data?.join?.state === "captcha"}
        botId={botId}
        cookieId={cookie.id}
      />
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
