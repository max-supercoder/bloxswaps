"use client";

import type { BotCookieState } from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import {
  DataTable,
  DataTableBody,
  DataTableHeader,
  DataTableRow,
} from "@botops/src/components/ui/data-table";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { KpiCard } from "@botops/src/components/ui/kpi-card";
import {
  FLEET_EMPTY_MESSAGE,
  FLEET_LOADING_MESSAGE,
} from "@botops/src/constants/empty-states";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import type { AccessGate } from "@botops/src/lib/access";
import { canRun, commandGate } from "@botops/src/lib/access";
import {
  daysUntil,
  formatAge,
  formatTimeLeft,
  pluralize,
  secondsSince,
  secondsUntil,
} from "@botops/src/lib/format";
import { describeImpact } from "@botops/src/lib/impact";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { BotState } from "@botops/src/types/bot-state";
import type { BotStatus } from "@botops/src/types/bot-status";
import type { HostState } from "@botops/src/types/host-state";
import { cn } from "@heroui/react";

// Bot · In rotation · State · Expires in · Last 401 · Actions
const COLUMNS = "minmax(150px,1fr) 110px 92px 120px 130px 160px";

// A cookie inside a week has to be planned around now, not next week
const EXPIRY_WATCH_DAYS = 7;

// Two cookies is the floor for a working rotation — under it a 401 has nothing to fall back to
const MIN_ROTATION = 2;

// The console-wide phrase for a value nothing writes, same as the host cards. Kept apart from "—",
// which this table uses for a real nothing — no expiry set, never rejected.
const NOT_REPORTED = "Not reported";

// A KPI value is set at 30px and would wrap, so up there the dash carries "no number" and the card's
// note carries the word. The paragraph under the band gives the reason once, for all three.
const NO_READING = "—";

const ROW_BUTTON =
  "h-[25px] rounded-[6px] border border-border bg-surface px-[9px] text-[10.5px] text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]";

type CookieAction = "inject" | "rotate";

// Neither action has a gateway event of its own: a restart is the only path that re-reads BotCookie
// and pushes .ROBLOSECURITY onto the device, so both run restartBot and the copy says so.
const COOKIE_ACTIONS: Record<
  CookieAction,
  {
    label: string;
    cta: string;
    title: (name: Bot["name"]) => string;
    sub: string;
  }
> = {
  inject: {
    label: "Inject cookie",
    cta: "Inject & restart",
    title: (name) => `Inject a fresh cookie into ${name}?`,
    sub: "Writes .ROBLOSECURITY straight into the emulator's WebView cookie DB over adb, then relaunches Roblox.",
  },
  rotate: {
    label: "Rotate",
    cta: "Rotate & restart",
    title: (name) => `Rotate ${name} onto its next cookie?`,
    sub: "Restarting re-reads the bot's cookies and injects whichever one the rotation hands out. The gateway has no separate rotate event yet, so this is the same relaunch.",
  },
};

interface CookieStateCopy {
  glyph: BotStatus;
  label: string;
  ink: string;
}

// The column keeps the cookie's own vocabulary — "Rejected", not the bot status "Cookie 401" — and
// borrows the status shapes so the meaning still arrives without colour.
const COOKIE_STATE: Record<
  NonNullable<BotCookieState["state"]>,
  CookieStateCopy
> = {
  rejected: { glyph: "auth", label: "Rejected", ink: "text-danger" },
  expiring: { glyph: "captcha", label: "Expiring", ink: "text-warning" },
  ok: { glyph: "live", label: "Valid", ink: "text-muted" },
};

// bot_cookie stores the cookie string and nothing else, so this is what every row reads today.
// "Valid" off no reading would send an operator past the bot that is actually rejected.
const COOKIE_STATE_UNREPORTED: CookieStateCopy = {
  glyph: "unknown",
  label: "Not reported",
  ink: "text-muted",
};

// A null state takes the two timestamps with it: "no expiry" and "never rejected" are only readings
// when the state itself is one.
const expiresLabel = (cookie: BotCookieState, now: number) => {
  if (cookie.state === null) return NOT_REPORTED;
  if (cookie.expiresAt === null) return "—";
  return formatTimeLeft(secondsUntil(cookie.expiresAt, now));
};

const last401Label = (cookie: BotCookieState, now: number) => {
  if (cookie.state === null) return NOT_REPORTED;
  if (cookie.last401At === null) return "—";
  return formatAge(secondsSince(cookie.last401At, now));
};

function CookieStateCell({ state }: { state: BotCookieState["state"] }) {
  const { glyph, label, ink } =
    state === null ? COOKIE_STATE_UNREPORTED : COOKIE_STATE[state];

  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span aria-hidden data-st={glyph} />
      <span className="sr-only">{label}</span>
      <span
        aria-hidden
        className={cn("truncate font-semibold", ink)}
        data-stlabel
      >
        {label}
      </span>
    </span>
  );
}

function CookieActionButton({
  action,
  gate,
  onRun,
}: {
  action: CookieAction;
  // Null when the operator may run it and the host snapshot is fresh enough to describe
  gate: AccessGate | null;
  onRun: () => void;
}) {
  const pushToast = useOverlaysStore((state) => state.pushToast);
  const { label } = COOKIE_ACTIONS[action];

  return (
    <button
      aria-disabled={gate !== null}
      className={cn(ROW_BUTTON, gate && "opacity-50")}
      data-btn
      onClick={() => {
        if (gate) {
          pushToast({ tone: "warning", title: gate.title, body: gate.body });
          return;
        }
        onRun();
      }}
      title={gate ? gate.title : undefined}
      type="button"
    >
      {label}
    </button>
  );
}

export function AuthCookiesScreen() {
  const { data, isPending } = useFleet();
  const { data: operator } = useOperator();
  const now = useFeedStore((state) => state.lastGoodAt);
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const runCommand = useRunCommand();

  const bots = data?.bots ?? [];
  const allowed = canRun(operator?.role ?? "none", "restartBot");
  const hostsByIp = new Map<Bot["ip"], HostState>(
    (data?.hosts ?? []).map((host) => [host.ip, host]),
  );

  // Three of these four tiles count a state nothing writes. A "0 rejected" off no reading at all is
  // the single most dangerous number this console could print, so they count only what is known and
  // say "Not reported" when that set is empty. The rotation size is a real bot_cookie row count.
  const stated = bots.filter((bot) => bot.cookie.state !== null);
  const dated = bots.filter((bot) => bot.cookie.expiresAt !== null);
  const rejected = stated.filter(
    (bot) => bot.cookie.state === "rejected",
  ).length;
  const expiring = dated.filter(
    (bot) =>
      bot.cookie.expiresAt !== null &&
      daysUntil(bot.cookie.expiresAt, now) <= EXPIRY_WATCH_DAYS,
  ).length;
  const single = bots.filter(
    (bot) => bot.cookie.inRotation < MIN_ROTATION,
  ).length;
  const healthy = stated.filter(
    (bot) => bot.cookie.state === "ok" && bot.cookie.inRotation >= MIN_ROTATION,
  ).length;

  // 401s first, then soonest expiry. The sort is the point of the screen: it is opened to find what
  // is already broken, and a rejected cookie has no expiry left to sort by.
  const rows = [...bots].sort((first, second) => {
    const rejectedFirst =
      Number(second.cookie.state === "rejected") -
      Number(first.cookie.state === "rejected");
    if (rejectedFirst !== 0) return rejectedFirst;

    return (
      (first.cookie.expiresAt ?? Number.POSITIVE_INFINITY) -
      (second.cookie.expiresAt ?? Number.POSITIVE_INFINITY)
    );
  });

  const run = (bot: BotState, action: CookieAction) => {
    const host = hostsByIp.get(bot.ip);
    if (!host) return;

    const copy = COOKIE_ACTIONS[action];
    openConfirm({
      title: copy.title(bot.name),
      sub: copy.sub,
      cta: copy.cta,
      impacts: describeImpact(bot, host, now),
      onRun: () => runCommand.mutate({ name: "restartBot", botId: bot.botId }),
    });
  };

  // An empty table has three meanings and only one of them is "nothing to do"
  const emptyMessage = () => {
    if (isPending) return FLEET_LOADING_MESSAGE;
    if (!data)
      return "We could not load the fleet. Reload the page to try again.";
    return FLEET_EMPTY_MESSAGE;
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-grid">
        <KpiCard
          label="Rejected now"
          note={
            stated.length === 0 ? NOT_REPORTED : "401 on the last Roblox call"
          }
          tone={rejected > 0 ? "danger" : "default"}
          value={stated.length === 0 ? NO_READING : String(rejected)}
        />
        <KpiCard
          label={`Expiring in ${EXPIRY_WATCH_DAYS}d`}
          note={
            dated.length === 0
              ? NOT_REPORTED
              : "Watchlist — inject before they lapse"
          }
          value={dated.length === 0 ? NO_READING : String(expiring)}
        />
        <KpiCard
          label="Single-cookie bots"
          note="No rotation left if one is rejected"
          value={String(single)}
        />
        <KpiCard
          label="Healthy"
          note={
            stated.length === 0
              ? NOT_REPORTED
              : `${MIN_ROTATION}+ cookies, no recent 401`
          }
          value={stated.length === 0 ? NO_READING : String(healthy)}
        />
      </div>

      {/* Retracts itself the moment one bot reports a state, exactly like the tiles above it */}
      {stated.length === 0 && (
        <p className="max-w-[86ch] text-[11px] text-muted">
          bot_cookie stores the cookie and the bot it belongs to, and nothing
          else, and no bot is reporting the health of its rotation. Until one
          does, the only cookie fact this screen can give you is how many each
          bot has in rotation.
        </p>
      )}

      {rows.length === 0 ? (
        <EmptyState message={emptyMessage()} />
      ) : (
        <DataTable ariaLabel="Cookie state by bot">
          <DataTableHeader columns={COLUMNS}>
            <span>Bot</span>
            <span>In rotation</span>
            <span>State</span>
            <span>Expires in</span>
            <span>Last 401</span>
            <span className="justify-self-end">Actions</span>
          </DataTableHeader>

          <DataTableBody>
            {rows.map((bot) => {
              const { expiresAt, inRotation, state } = bot.cookie;
              const expiringSoon =
                expiresAt !== null &&
                daysUntil(expiresAt, now) <= EXPIRY_WATCH_DAYS;

              return (
                <DataTableRow columns={COLUMNS} key={bot.botId}>
                  <span className="truncate font-semibold">{bot.name}</span>

                  <span
                    className={cn(
                      "text-muted tabular-nums",
                      inRotation < MIN_ROTATION && "text-warning",
                    )}
                  >
                    {pluralize(inRotation, "cookie")}
                  </span>

                  <CookieStateCell state={state} />

                  <span
                    className={cn(
                      "text-muted tabular-nums",
                      expiringSoon && "text-warning",
                    )}
                  >
                    {expiresLabel(bot.cookie, now)}
                  </span>

                  <span className="text-muted tabular-nums">
                    {last401Label(bot.cookie, now)}
                  </span>

                  <div className="flex justify-self-end gap-1">
                    <CookieActionButton
                      action="inject"
                      gate={commandGate(
                        allowed,
                        COOKIE_ACTIONS.inject.label,
                        bot,
                        hostsByIp.get(bot.ip),
                      )}
                      onRun={() => run(bot, "inject")}
                    />
                    <CookieActionButton
                      action="rotate"
                      gate={commandGate(
                        allowed,
                        COOKIE_ACTIONS.rotate.label,
                        bot,
                        hostsByIp.get(bot.ip),
                      )}
                      onRun={() => run(bot, "rotate")}
                    />
                  </div>
                </DataTableRow>
              );
            })}
          </DataTableBody>
        </DataTable>
      )}
    </div>
  );
}
