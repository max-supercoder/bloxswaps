"use client";

import {
  CONNECTION_LABELS,
  CONNECTION_MARKER,
} from "@botops/src/constants/connection";
import { SCREEN_BY_SEGMENT, SCREENS } from "@botops/src/constants/screens";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useHydrated } from "@botops/src/hooks/util/useHydrated";
import { formatSecondsAgo } from "@botops/src/lib/format";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { usePreferencesStore } from "@botops/src/stores/preferences";
import type { ConnectionState } from "@botops/src/types/connection";
import type { Density } from "@botops/src/types/preferences";
import { cn, ToggleButton, ToggleButtonGroup, Tooltip } from "@heroui/react";
import {
  CircleHalfIcon,
  KeyboardIcon,
  PauseIcon,
  PlayIcon,
} from "@phosphor-icons/react";
import { usePathname } from "next/navigation";

const DENSITIES: Density[] = ["compact", "cozy"];

const CHIP_TEXT: Record<ConnectionState, string> = {
  live: "text-foreground",
  paused: "text-muted",
  reconnecting: "text-warning",
  expired: "text-danger",
};

const CHIP_BORDER: Record<ConnectionState, string> = {
  live: "border-border",
  paused: "border-border",
  reconnecting: "border-[color-mix(in_oklab,var(--warning)_45%,var(--border))]",
  expired: "border-[color-mix(in_oklab,var(--danger)_45%,var(--border))]",
};

// The header lives in the layout, so the screen it names comes from the route, not from a prop.
const resolveScreen = (pathname: string): keyof typeof SCREENS => {
  const [segment] = pathname.split("/").filter(Boolean);
  if (!segment) return "overview";
  return SCREEN_BY_SEGMENT[segment] ?? "overview";
};

// Live and Paused read out the frozen clock; a dropped socket says how old the state is instead.
const resolveChipDetail = (
  connection: ConnectionState,
  staleSeconds: number,
  clock: string,
) => {
  if (connection === "reconnecting") return formatSecondsAgo(staleSeconds);
  if (connection === "expired") return "reload to continue";
  return clock;
};

export function Header() {
  const pathname = usePathname();
  const { data } = useFleet();
  const connection = useFeedStore((state) => state.connection);
  const paused = useFeedStore((state) => state.paused);
  const staleSeconds = useFeedStore((state) => state.staleSeconds);
  const lastGoodAt = useFeedStore((state) => state.lastGoodAt);
  const setPaused = useFeedStore((state) => state.setPaused);
  const storedDensity = usePreferencesStore((state) => state.density);
  const setDensity = usePreferencesStore((state) => state.setDensity);
  const storedContrast = usePreferencesStore((state) => state.contrast);
  const setContrast = usePreferencesStore((state) => state.setContrast);
  const toggleKeyboardPanel = useOverlaysStore(
    (state) => state.toggleKeyboardPanel,
  );
  const hydrated = useHydrated();

  const screen = SCREENS[resolveScreen(pathname)];
  // The wall clock only exists in the browser, so it renders once hydration has caught up
  const clock = hydrated
    ? new Date(lastGoodAt).toLocaleTimeString("en-GB")
    : "";
  // Persisted preferences rehydrate before React does, so the server markup always carries the
  // store defaults — the toggles show those until hydration catches up, or they mismatch.
  const density = hydrated ? storedDensity : "compact";
  const highContrast = hydrated && storedContrast === "high";
  const feedLocked = connection === "reconnecting" || connection === "expired";

  return (
    <header className="sticky top-0 z-20 flex items-center gap-3.5 border-border border-b bg-[color-mix(in_oklab,var(--overlay)_88%,transparent)] px-[18px] py-[11px] backdrop-blur-[8px]">
      <div className="min-w-0">
        <h1 className="font-bold text-[15px] leading-[1.2] tracking-[-0.01em]">
          {screen.title}
        </h1>
        <p className="mt-0.5 text-[11px] text-muted leading-[1.35]">
          {screen.description.replace(
            "{count}",
            String(data?.bots.length ?? 0),
          )}
        </p>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <output
          aria-live="polite"
          className={cn(
            "flex items-center gap-[7px] rounded-full border bg-surface px-2.5 py-[5px] text-[11px] tabular-nums",
            CHIP_BORDER[connection],
          )}
        >
          <span
            aria-hidden
            className="animate-bo-pulse"
            data-st={CONNECTION_MARKER[connection]}
          />
          <span className={cn("font-semibold", CHIP_TEXT[connection])}>
            {CONNECTION_LABELS[connection]}
          </span>
          {/* Both the clock and the staleness count rewrite every second, so they stay out of the
              live region — otherwise it announces once a second and drowns out everything else. */}
          <span aria-hidden className="text-muted">
            {resolveChipDetail(connection, staleSeconds, clock)}
          </span>
        </output>

        <button
          aria-pressed={paused}
          className="flex h-7 items-center gap-1.5 rounded-[7px] border border-border bg-surface px-2.5 text-[11.5px] text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45"
          data-btn
          disabled={feedLocked}
          onClick={() => setPaused(!paused)}
          title="Pause or resume the live feed"
          type="button"
        >
          {paused ? <PlayIcon size={14} /> : <PauseIcon size={14} />}
          <span>{paused ? "Resume" : "Pause"}</span>
        </button>

        <ToggleButtonGroup
          aria-label="Row density"
          className="gap-0.5 rounded-lg border border-border bg-surface p-0.5"
          disallowEmptySelection
          onSelectionChange={(keys) => {
            const next = DENSITIES.find((option) => keys.has(option));
            if (next) setDensity(next);
          }}
          selectedKeys={[density]}
          selectionMode="single"
          size="sm"
        >
          {DENSITIES.map((option) => (
            <ToggleButton
              key={option}
              className={cn(
                "h-6 rounded-[6px] px-2 font-normal text-[11px] text-foreground capitalize",
                density === option && "bg-segment",
              )}
              id={option}
              variant="ghost"
            >
              {option}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>

        {/* HeroUI's ToggleButton forwards react-aria props only, so the hover label is a Tooltip
            rather than a native title — same affordance, and it reaches keyboard focus too. */}
        <Tooltip delay={0}>
          <ToggleButton
            aria-label="High-contrast mode"
            className={cn(
              "size-7 rounded-[7px] border border-border bg-surface text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]",
              highContrast && "bg-segment",
            )}
            isIconOnly
            isSelected={highContrast}
            onChange={(isSelected) =>
              setContrast(isSelected ? "high" : "normal")
            }
            size="sm"
          >
            <CircleHalfIcon size={15} />
          </ToggleButton>
          <Tooltip.Content>High-contrast mode</Tooltip.Content>
        </Tooltip>

        <button
          aria-label="Keyboard shortcuts"
          className="grid size-7 place-items-center rounded-[7px] border border-border bg-surface text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]"
          data-btn
          onClick={toggleKeyboardPanel}
          title="Keyboard shortcuts"
          type="button"
        >
          <KeyboardIcon size={15} />
        </button>
      </div>
    </header>
  );
}
