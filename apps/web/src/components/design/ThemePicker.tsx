"use client";

import { cn } from "@heroui/react";
import { ArrowCounterClockwiseIcon, CheckIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import {
  ALL_THEMES,
  THEME_GROUPS,
  THEME_STORAGE_KEY,
  type Theme,
} from "./themes";

const DEFAULT_THEME_ID = "dark";

function ThemeSwatch({ theme }: { theme: Theme }) {
  return (
    <span
      aria-hidden
      className="flex h-12 w-full overflow-hidden rounded-md ring-1 ring-inset ring-white/10"
    >
      <span className="flex-1" style={{ backgroundColor: theme.bg }} />
      <span className="flex-1" style={{ backgroundColor: theme.surface }} />
      <span className="flex-1" style={{ backgroundColor: theme.default }} />
      <span className="w-1/3" style={{ backgroundColor: theme.accent }} />
    </span>
  );
}

// Scoped mini mock that inherits all `var(--…)` tokens from a wrapper carrying
// `data-theme={theme.id}`. The CSS in globals.css defines `[data-theme='X']`
// blocks that cascade naturally — no need to apply the theme to <html>.
function ThemeMock({ theme }: { theme: Theme }) {
  return (
    <div
      data-theme={theme.id}
      className="flex h-12 w-full items-stretch gap-2 rounded-md p-1.5 ring-1 ring-inset ring-white/10"
      style={{ backgroundColor: "var(--background)" }}
    >
      <div
        className="flex flex-1 flex-col justify-center gap-1 rounded-sm px-2 py-1"
        style={{
          backgroundColor: "var(--surface)",
          boxShadow: "0 0 0 1px var(--border) inset",
        }}
      >
        <span
          className="block h-1 w-3/5 rounded-full"
          style={{ backgroundColor: "var(--foreground)", opacity: 0.85 }}
        />
        <span
          className="block h-1 w-2/5 rounded-full"
          style={{ backgroundColor: "var(--muted)", opacity: 0.45 }}
        />
      </div>
      <div className="flex flex-col justify-center gap-1">
        <span
          className="flex h-4 w-12 items-center justify-center rounded-sm text-[8px] font-semibold tracking-wide"
          style={{
            backgroundImage:
              "linear-gradient(to right, var(--accent), oklch(from var(--accent) calc(l - 0.08) c h))",
            color: "var(--accent-foreground)",
          }}
        >
          TRADE
        </span>
        <span
          className="block h-2 w-12 rounded-sm"
          style={{ backgroundColor: "var(--default)" }}
        />
      </div>
    </div>
  );
}

function ThemeCard({
  theme,
  isActive,
  onApply,
}: {
  theme: Theme;
  isActive: boolean;
  onApply: (id: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const showMock = hovered;

  return (
    <button
      aria-pressed={isActive}
      className={cn(
        "group flex flex-col gap-3 rounded-lg border border-border bg-overlay p-3 text-left transition-all cursor-pointer",
        "hover:border-white/15 hover:bg-overlay/80",
        isActive &&
          "border-accent/50 ring-1 ring-inset ring-accent/30 bg-overlay",
      )}
      onBlur={() => setHovered(false)}
      onClick={() => onApply(theme.id)}
      onFocus={() => setHovered(true)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      type="button"
    >
      <div className="relative h-12 w-full">
        <AnimatePresence initial={false} mode="wait">
          {showMock ? (
            <motion.div
              animate={{ opacity: 1 }}
              className="absolute inset-0"
              exit={{ opacity: 0 }}
              initial={{ opacity: 0 }}
              key="mock"
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              <ThemeMock theme={theme} />
            </motion.div>
          ) : (
            <motion.div
              animate={{ opacity: 1 }}
              className="absolute inset-0"
              exit={{ opacity: 0 }}
              initial={{ opacity: 0 }}
              key="swatch"
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              <ThemeSwatch theme={theme} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-white/90">{theme.name}</span>
        {isActive ? (
          <CheckIcon className="text-accent" size={14} weight="bold" />
        ) : (
          <span className="text-[10px] font-mono uppercase tracking-wider text-white/30">
            {theme.id}
          </span>
        )}
      </div>
    </button>
  );
}

const FALLBACK_THEME: Theme = {
  id: DEFAULT_THEME_ID,
  name: "Default",
  bg: "oklch(8.5% 0.013 263)",
  surface: "oklch(17% 0.014 263)",
  default: "oklch(26% 0.018 263)",
  accent: "oklch(61.94% 0.2122 20.10)",
};

export default function ThemePicker() {
  const [themeId, setThemeId] = useState<string>(DEFAULT_THEME_ID);
  const activeTheme =
    ALL_THEMES.find((t) => t.id === themeId) ?? FALLBACK_THEME;
  const activeGroup = THEME_GROUPS.find((g) =>
    g.themes.some((t) => t.id === themeId),
  );

  useEffect(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && ALL_THEMES.some((t) => t.id === saved)) {
      setThemeId(saved);
    }
  }, []);

  const apply = (id: string) => {
    setThemeId(id);
    document.documentElement.setAttribute("data-theme", id);
    localStorage.setItem(THEME_STORAGE_KEY, id);
  };

  const reset = () => {
    setThemeId(DEFAULT_THEME_ID);
    document.documentElement.removeAttribute("data-theme");
    localStorage.removeItem(THEME_STORAGE_KEY);
  };

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-overlay/60 px-4 py-3">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs text-white/50">
          <span>
            <span className="text-white/80">{ALL_THEMES.length}</span> themes
          </span>
          <span className="text-white/20">·</span>
          <span>
            <span className="text-white/80">{THEME_GROUPS.length}</span> groups
          </span>
          <span className="text-white/20">·</span>
          <span>
            current:{" "}
            <span className="font-medium text-white/90">
              {activeTheme.name}
            </span>
            {activeGroup && (
              <span className="text-white/30"> / {activeGroup.label}</span>
            )}
          </span>
        </div>
        <button
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-overlay px-2.5 py-1.5 text-[11px] font-medium text-white/70 transition-colors hover:border-white/15 hover:text-white/90 cursor-pointer"
          onClick={reset}
          type="button"
        >
          <ArrowCounterClockwiseIcon size={12} weight="bold" />
          Reset to default
        </button>
      </div>

      {THEME_GROUPS.map((group) => (
        <section
          className="flex flex-col gap-4 border-t border-border/60 pt-8 first:border-t-0 first:pt-0"
          key={group.label}
        >
          <header className="flex items-baseline gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-white/50">
              {group.label}
            </h2>
            <span className="text-[11px] text-white/25">
              {group.themes.length}
            </span>
          </header>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {group.themes.map((t) => (
              <ThemeCard
                isActive={t.id === themeId}
                key={t.id}
                onApply={apply}
                theme={t}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
