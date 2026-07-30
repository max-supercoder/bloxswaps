"use client";

import type { Bot } from "@bloxswaps/database";
import {
  DataTable,
  DataTableBody,
  DataTableHeader,
  DataTableRow,
} from "@botops/src/components/ui/data-table";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { KpiCard } from "@botops/src/components/ui/kpi-card";
import { MIN_COOKIE_ROTATION } from "@botops/src/constants/cookies";
import {
  FLEET_EMPTY_MESSAGE,
  FLEET_ERROR_MESSAGE,
  FLEET_LOADING_MESSAGE,
} from "@botops/src/constants/empty-states";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import { canRun, commandGate } from "@botops/src/lib/access";
import { pluralize } from "@botops/src/lib/format";
import { describeImpact } from "@botops/src/lib/impact";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { BotState } from "@botops/src/types/bot-state";
import type { HostState } from "@botops/src/types/host-state";
import { cn } from "@heroui/react";

// Bot · On file · Actions
const COLUMNS = "minmax(150px,1fr) 140px 160px";

const ROW_BUTTON =
  "h-[25px] rounded-[6px] border border-border bg-surface px-[9px] text-[10.5px] text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]";

// None cannot sign in at all; one is a single rejection away from the same place
const cookieCountInk = (cookieCount: BotState["cookieCount"]) => {
  if (cookieCount === 0) return "text-danger";
  if (cookieCount < MIN_COOKIE_ROTATION) return "text-warning";
  return "text-muted";
};

export function AuthCookiesScreen() {
  const { data, error, isPending } = useFleet();
  const { data: operator } = useOperator();
  const now = useFeedStore((state) => state.lastGoodAt);
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const pushToast = useOverlaysStore((state) => state.pushToast);
  const runCommand = useRunCommand();

  const bots = data?.bots ?? [];
  const allowed = canRun(operator?.role ?? "none", "restartBot");
  const hostsByIp = new Map<Bot["ip"], HostState>(
    (data?.hosts ?? []).map((host) => [host.ip, host]),
  );

  const none = bots.filter((bot) => bot.cookieCount === 0).length;
  const single = bots.filter(
    (bot) => bot.cookieCount > 0 && bot.cookieCount < MIN_COOKIE_ROTATION,
  ).length;
  const spare = bots.filter(
    (bot) => bot.cookieCount >= MIN_COOKIE_ROTATION,
  ).length;

  // Fewest first. The screen is opened to find the bots one rejection away from being stuck.
  const rows = [...bots].sort(
    (first, second) =>
      first.cookieCount - second.cookieCount ||
      first.name.localeCompare(second.name),
  );

  // A restart is the only path that re-reads BotCookie and pushes .ROBLOSECURITY to the device
  const inject = (bot: BotState) => {
    const host = hostsByIp.get(bot.ip);
    if (!host) return;

    openConfirm({
      title: `Inject a fresh cookie into ${bot.name}?`,
      sub: "Writes .ROBLOSECURITY straight into the emulator's WebView cookie DB over adb, then relaunches Roblox.",
      cta: "Inject & restart",
      impacts: describeImpact(bot, host, now),
      onRun: () => runCommand.mutate({ name: "restartBot", botId: bot.botId }),
    });
  };

  const emptyMessage = () => {
    if (isPending) return FLEET_LOADING_MESSAGE;
    if (error) return FLEET_ERROR_MESSAGE;
    return FLEET_EMPTY_MESSAGE;
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-grid">
        <KpiCard
          label="No cookie on file"
          note="Cannot sign in at all until one is added"
          tone={none > 0 ? "danger" : "default"}
          value={String(none)}
        />
        <KpiCard
          label="Single-cookie bots"
          note="Nothing to fall back to if Roblox rejects it"
          value={String(single)}
        />
        <KpiCard
          label="With a spare"
          note={`${MIN_COOKIE_ROTATION} or more on file`}
          value={String(spare)}
        />
      </div>

      <p className="max-w-[86ch] text-[11px] text-muted">
        bot_cookie stores the cookie and the bot it belongs to, and nothing
        else. There is no expiry on record, nothing keeps a note of a rejection,
        and no bot reports whether Roblox still accepts the one it is using — so
        the only cookie fact this screen can give you is how many each bot has.
        A bot whose cookie has already been rejected looks, from here, like any
        other.
      </p>

      {rows.length === 0 ? (
        <EmptyState message={emptyMessage()} />
      ) : (
        <DataTable ariaLabel="Cookies by bot">
          <DataTableHeader columns={COLUMNS}>
            <span>Bot</span>
            <span>On file</span>
            <span className="justify-self-end">Actions</span>
          </DataTableHeader>

          <DataTableBody>
            {rows.map((bot) => {
              const gate = commandGate(
                allowed,
                "Inject cookie",
                bot,
                hostsByIp.get(bot.ip),
              );

              return (
                <DataTableRow columns={COLUMNS} key={bot.botId}>
                  <span className="truncate font-semibold">{bot.name}</span>

                  <span
                    className={cn(
                      "tabular-nums",
                      cookieCountInk(bot.cookieCount),
                    )}
                  >
                    {pluralize(bot.cookieCount, "cookie")}
                  </span>

                  <button
                    aria-disabled={gate !== null}
                    className={cn(
                      ROW_BUTTON,
                      "justify-self-end",
                      gate && "opacity-50",
                    )}
                    data-btn
                    onClick={() => {
                      if (gate) {
                        pushToast({
                          tone: "warning",
                          title: gate.title,
                          body: gate.body,
                        });
                        return;
                      }
                      inject(bot);
                    }}
                    title={gate ? gate.title : undefined}
                    type="button"
                  >
                    Inject cookie
                  </button>
                </DataTableRow>
              );
            })}
          </DataTableBody>
        </DataTable>
      )}
    </div>
  );
}
