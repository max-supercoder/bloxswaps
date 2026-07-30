"use client";

import { NAV_ICONS } from "@botops/src/components/nav-icons";
import { NAV_ITEMS, ROUTES } from "@botops/src/constants/nav";
import { PALETTE_MAX_RESULTS } from "@botops/src/constants/overlays";
import { STATUS_LABELS } from "@botops/src/constants/status";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import {
  ADMIN_ONLY_TOOLTIP,
  adminOnlyToastBody,
  canRun,
} from "@botops/src/lib/access";
import { deriveBotStatus } from "@botops/src/lib/bot-status";
import { pluralize } from "@botops/src/lib/format";
import { planStaggeredRestart } from "@botops/src/lib/stagger";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { usePreferencesStore } from "@botops/src/stores/preferences";
import type { BotState } from "@botops/src/types/bot-state";
import { cn, Input, Kbd, Modal, TextField } from "@heroui/react";
import type { Icon } from "@phosphor-icons/react";
import {
  ArrowClockwiseIcon,
  CircleHalfIcon,
  MagnifyingGlassIcon,
  PauseIcon,
  PlayIcon,
  QueueIcon,
  RobotIcon,
  RowsIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";

interface PaletteItem {
  // Labels flip with state (pause/resume, contrast, density) and with a bot rename — key on this
  id: string;
  label: string;
  // The right-aligned category: "screen", "action", "view", "a11y", or a bot's status label
  hint: string;
  icon: Icon;
  gated?: boolean;
  run: () => void;
}

function PaletteRow({
  item,
  onPress,
}: {
  item: PaletteItem;
  onPress: (item: PaletteItem) => void;
}) {
  const RowIcon = item.icon;

  return (
    <button
      aria-disabled={item.gated}
      className={cn(
        "flex w-full items-center gap-[11px] rounded-lg px-2.5 py-2.5 text-left text-[12.5px] transition-colors duration-fast ease-brand",
        "hover:bg-[color-mix(in_oklab,var(--surface)_70%,transparent)]",
        item.gated && "opacity-50",
      )}
      data-btn
      onClick={() => onPress(item)}
      title={item.gated ? ADMIN_ONLY_TOOLTIP : undefined}
      type="button"
    >
      <RowIcon className="flex-none text-muted" size={15} />
      <span>{item.label}</span>
      <span className="ml-auto text-[10.5px] text-muted">
        {item.gated ? ADMIN_ONLY_TOOLTIP : item.hint}
      </span>
    </button>
  );
}

export function CommandPalette() {
  const router = useRouter();
  const { data: fleet } = useFleet();
  const { data: operator } = useOperator();
  const runCommand = useRunCommand();

  const paletteQuery = useOverlaysStore((state) => state.paletteQuery);
  const setPaletteQuery = useOverlaysStore((state) => state.setPaletteQuery);
  const closeOverlays = useOverlaysStore((state) => state.closeOverlays);
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const pushToast = useOverlaysStore((state) => state.pushToast);

  const connection = useFeedStore((state) => state.connection);
  const paused = useFeedStore((state) => state.paused);
  const setPaused = useFeedStore((state) => state.setPaused);

  const { contrast, density, setContrast, setDensity } = usePreferencesStore();

  const bots = fleet?.bots ?? [];
  const offline = bots.filter((bot) => deriveBotStatus(bot) === "down");
  const role = operator?.role ?? "none";

  const confirmRestartOffline = (targets: BotState[]) => {
    const holding = targets.filter((bot) => bot.snapshot?.trade).length;

    openConfirm({
      title: "Restart every offline bot",
      sub: `${pluralize(targets.length, "bot")} with no socket, paced one per host`,
      cta: `Restart ${targets.length}`,
      impacts: [
        {
          text: `${pluralize(targets.length, "offline bot")} restart over ${pluralize(planStaggeredRestart(targets).length, "wave")}, one per host at a time`,
          severity: "ok",
        },
        holding > 0
          ? {
              text: `${pluralize(holding, "bot")} holding a trade restart last, so no leg is cancelled mid-flight`,
              severity: "warn",
            }
          : { text: "No offline bot is holding a trade", severity: "ok" },
      ],
      onRun: () =>
        runCommand.mutate({
          name: "staggeredRestart",
          botIds: targets.map((bot) => bot.botId),
        }),
    });
  };

  // Pause exists only while the socket is up — a dropped or expired feed is already frozen
  const feedItems: PaletteItem[] =
    connection === "reconnecting" || connection === "expired"
      ? []
      : [
          {
            id: "feed-pause",
            label: paused ? "Resume the live feed" : "Pause the live feed",
            hint: "view",
            icon: paused ? PlayIcon : PauseIcon,
            run: () => setPaused(!paused),
          },
        ];

  // A whole fleet that is up has nothing to restart, so the row does not offer the no-op
  const restartItems: PaletteItem[] =
    offline.length === 0
      ? []
      : [
          {
            id: "restart-offline",
            label: "Restart every offline bot",
            hint: pluralize(offline.length, "bot"),
            icon: ArrowClockwiseIcon,
            gated: !canRun(role, "staggeredRestart"),
            run: () => confirmRestartOffline(offline),
          },
        ];

  const items: PaletteItem[] = [
    ...NAV_ITEMS.map((item) => ({
      id: `nav:${item.href}`,
      label: `Go to ${item.label.toLowerCase()}`,
      hint: "screen",
      icon: NAV_ICONS[item.icon],
      run: () => router.push(item.href),
    })),
    {
      id: "stagger",
      label: "Plan a staggered restart",
      hint: "action",
      icon: QueueIcon,
      run: () => router.push(ROUTES.stagger),
    },
    ...restartItems,
    ...feedItems,
    {
      id: "contrast",
      label:
        contrast === "high"
          ? "Turn off high contrast"
          : "Turn on high contrast",
      hint: "a11y",
      icon: CircleHalfIcon,
      run: () => setContrast(contrast === "high" ? "normal" : "high"),
    },
    {
      id: "density",
      label:
        density === "compact"
          ? "Switch to cozy rows"
          : "Switch to compact rows",
      hint: "a11y",
      icon: RowsIcon,
      run: () => setDensity(density === "compact" ? "cozy" : "compact"),
    },
    ...bots.map((bot) => ({
      id: `bot:${bot.botId}`,
      label: `Open ${bot.name}`,
      hint: STATUS_LABELS[deriveBotStatus(bot)],
      icon: RobotIcon,
      run: () => router.push(ROUTES.bot(bot.botId)),
    })),
  ];

  const query = paletteQuery.trim().toLowerCase();
  const results = items
    .filter((item) => item.label.toLowerCase().includes(query))
    .slice(0, PALETTE_MAX_RESULTS);

  const press = (item: PaletteItem) => {
    if (item.gated) {
      pushToast({
        tone: "warning",
        title: ADMIN_ONLY_TOOLTIP,
        body: adminOnlyToastBody(item.label),
      });
      return;
    }

    closeOverlays();
    item.run();
  };

  return (
    <Modal.Backdrop isOpen onOpenChange={closeOverlays} variant="blur">
      <Modal.Container
        className="w-full max-w-[560px] pt-[12vh] data-[entering=true]:animate-none"
        placement="top"
      >
        <Modal.Dialog
          aria-label="Command palette"
          className="animate-bo-pop rounded-lg border border-border"
        >
          <div className="flex items-center gap-2.5 border-border border-b px-[15px] py-3">
            <MagnifyingGlassIcon className="flex-none text-muted" size={16} />
            <TextField
              aria-label="Command"
              className="min-w-0 flex-1"
              onChange={setPaletteQuery}
              value={paletteQuery}
            >
              <Input
                autoFocus
                className="border-0 bg-transparent px-0 text-sm shadow-none"
                placeholder="Run a command, or jump to a bot"
              />
            </TextField>
            <Kbd className="flex-none">esc</Kbd>
          </div>

          <div className="max-h-[46vh] overflow-y-auto p-1.5">
            {results.map((item) => (
              <PaletteRow item={item} key={item.id} onPress={press} />
            ))}
          </div>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
