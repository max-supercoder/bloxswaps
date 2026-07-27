"use client";

import { EMULATOR_RESTART_TIMEOUT_MS } from "@bloxswaps/common";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { Panel } from "@botops/src/components/ui/panel";
import { StatusMarker } from "@botops/src/components/ui/status-marker";
import { ROUTES } from "@botops/src/constants/nav";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import {
  ADMIN_ONLY_TOOLTIP,
  adminOnlyToastBody,
  canRun,
} from "@botops/src/lib/access";
import {
  botsNeedingAttention,
  deriveBotStatus,
} from "@botops/src/lib/bot-status";
import { pluralize } from "@botops/src/lib/format";
import {
  planStaggeredRestart,
  type RestartWave,
} from "@botops/src/lib/stagger";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { useSelectionStore } from "@botops/src/stores/selection";
import type { BotState } from "@botops/src/types/bot-state";
import { cn } from "@heroui/react";
import { ArrowLeftIcon, PlayIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";

function WavePanel({ wave }: { wave: RestartWave }) {
  return (
    <Panel
      action={
        <span className="text-[10.5px] text-muted tabular-nums">
          {wave.eta}
        </span>
      }
      icon={
        <span className="grid size-[22px] flex-none place-items-center rounded-md bg-surface font-bold text-[11px] tabular-nums">
          {wave.index}
        </span>
      }
      title={wave.title}
    >
      <div className="flex flex-wrap gap-1.5 px-pane py-2.5">
        {wave.bots.map((bot) => (
          <span
            className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px]"
            key={bot.botId}
          >
            <StatusMarker status={deriveBotStatus(bot)} />
            {bot.name}
            <span className="text-muted">{bot.host}</span>
          </span>
        ))}
      </div>
    </Panel>
  );
}

export function StaggerPlan() {
  const router = useRouter();
  const { data, isPending } = useFleet();
  const { data: operator } = useOperator();
  const runCommand = useRunCommand();
  const selectedBotIds = useSelectionStore((state) => state.selectedBotIds);
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const pushToast = useOverlaysStore((state) => state.pushToast);

  const bots = data?.bots ?? [];
  const selected = bots.filter((bot) => selectedBotIds.has(bot.botId));
  const targets: BotState[] =
    selected.length > 0 ? selected : botsNeedingAttention(bots);
  const waves = planStaggeredRestart(targets);
  const allowed = canRun(operator?.role ?? "none", "staggeredRestart");

  const start = () => {
    if (!allowed) {
      pushToast({
        tone: "warning",
        title: ADMIN_ONLY_TOOLTIP,
        body: adminOnlyToastBody("Starting a restart plan"),
      });
      return;
    }

    const botIds = targets.map((bot) => bot.botId);
    const holding = targets.filter((bot) => bot.trade !== null).length;
    // A bot with no bot:<id>:lobby key has no lobby left to drop — the key's absence is "gone",
    // not "unread", so it is left out of the sum rather than counted as an unknown quantity.
    const lobbies = targets.flatMap((bot) => bot.lobby ?? []);
    const players = lobbies.reduce((total, lobby) => total + lobby.count, 0);

    openConfirm({
      title: "Start the restart plan",
      sub: `${pluralize(botIds.length, "bot")} over ${pluralize(waves.length, "wave")}, ${EMULATOR_RESTART_TIMEOUT_MS / 1000}s of boot budget each`,
      cta: "Start plan",
      impacts: [
        {
          text: `${pluralize(botIds.length, "bot")} power-cycle over ${pluralize(waves.length, "wave")}, one per host at a time`,
          severity: "ok",
        },
        holding > 0
          ? {
              text: `${pluralize(holding, "bot")} holding a trade go in the last waves, so no leg is cancelled mid-flight`,
              severity: "warn",
            }
          : { text: "No bot in this plan is holding a trade", severity: "ok" },
        {
          text: `${pluralize(players, "player")} across these lobbies will be dropped`,
          severity: "ok",
        },
      ],
      onRun: () =>
        runCommand.mutate(
          { name: "staggeredRestart", botIds },
          {
            onSuccess: () => {
              pushToast({
                tone: "info",
                title: "Restart plan started",
                body: `${pluralize(botIds.length, "bot")} queued over ${pluralize(waves.length, "wave")}. There is no progress view for a plan yet — watch the fleet.`,
              });
              router.push(ROUTES.fleet);
            },
          },
        ),
    });
  };

  if (isPending) return <EmptyState message="Loading the fleet…" />;
  if (!data)
    return (
      <EmptyState message="We could not load the fleet. Reload the page to try again." />
    );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <Link
          className="flex h-7 items-center gap-1.5 rounded-[7px] border border-border bg-surface px-2.5 text-[11.5px] text-muted transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]"
          data-btn
          href={ROUTES.fleet}
        >
          <ArrowLeftIcon size={13} />
          Fleet
        </Link>

        <p className="max-w-[76ch] text-[11.5px] text-muted">
          One power-cycle per host at a time,{" "}
          {EMULATOR_RESTART_TIMEOUT_MS / 1000}s budget each. Bots holding a
          trade go last so no leg is cancelled mid-flight.
        </p>

        <button
          aria-disabled={!allowed}
          className={cn(
            "ml-auto flex h-[30px] items-center gap-1.5 rounded-[7px] bg-accent px-3 font-semibold text-[12px] text-accent-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]",
            (!allowed || targets.length === 0) && "opacity-50",
          )}
          data-btn
          disabled={targets.length === 0}
          onClick={start}
          title={allowed ? undefined : ADMIN_ONLY_TOOLTIP}
          type="button"
        >
          <PlayIcon size={14} />
          Start plan
        </button>
      </div>

      {waves.length === 0 ? (
        <EmptyState message="Nothing to restart — pick rows in the fleet table, or wait for a bot to need a human." />
      ) : (
        waves.map((wave) => <WavePanel key={wave.index} wave={wave} />)
      )}
    </div>
  );
}
