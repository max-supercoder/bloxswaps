"use client";

import Logo from "@botops/public/svg/Logo.svg";
import { NAV_ICONS } from "@botops/src/components/nav-icons";
import {
  CONNECTION_FOOTER,
  CONNECTION_MARKER,
  ROLE_LABELS,
} from "@botops/src/constants/connection";
import { EASE_BRAND } from "@botops/src/constants/motion";
import { NAV_ITEMS } from "@botops/src/constants/nav";
import { ATTENTION_STATUSES } from "@botops/src/constants/status";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { deriveBotStatus } from "@botops/src/lib/bot-status";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { Operator } from "@botops/src/types/operator";
import { cn } from "@heroui/react";
import {
  MagnifyingGlassIcon,
  UserCircleIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = (typeof NAV_ITEMS)[number];
type NavCounts = Record<NonNullable<NavItem["counter"]>, number>;

function NavCounter({
  counter,
  counts,
}: {
  counter: NavItem["counter"];
  counts: NavCounts;
}) {
  if (counter === null) return null;

  const value = counts[counter];

  if (counter === "bots") {
    return (
      <span className="ml-auto text-[10.5px] text-muted tabular-nums">
        {value}
      </span>
    );
  }

  // An amber or red zero is noise on a fleet that is fine — the pill only appears when it matters
  if (value === 0) return null;

  return (
    <span
      className={cn(
        "ml-auto rounded-full px-[5px] py-px text-[10px] font-bold tabular-nums",
        counter === "captcha" &&
          "bg-[color-mix(in_oklab,var(--warning)_20%,transparent)] text-warning",
        counter === "incidents" &&
          "bg-[color-mix(in_oklab,var(--danger)_22%,transparent)] text-danger",
      )}
    >
      {value}
    </span>
  );
}

export function Sidebar({ operator }: { operator: Operator }) {
  const pathname = usePathname();
  const { data } = useFleet();
  const connection = useFeedStore((state) => state.connection);
  const togglePalette = useOverlaysStore((state) => state.togglePalette);

  const statuses = (data?.bots ?? []).map(deriveBotStatus);
  const counts: NavCounts = {
    bots: statuses.length,
    captcha: statuses.filter((status) => status === "captcha").length,
    incidents: statuses.filter((status) => ATTENTION_STATUSES.has(status))
      .length,
  };

  return (
    <aside className="sticky top-0 flex h-screen w-[214px] flex-none flex-col border-border border-r bg-overlay">
      <div className="flex flex-col gap-[7px] px-[14px] pt-[15px] pb-[13px]">
        <Image
          alt="Bloxswaps"
          className="h-auto w-[126px]"
          priority
          src={Logo}
        />
        <div className="text-[11px] text-muted">Bot operations</div>
      </div>

      <div className="mx-3 h-px bg-separator" />

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-2">
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const NavIcon = NAV_ICONS[item.icon];

          return (
            <Link
              key={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex w-full items-center gap-[11px] rounded-[7px] px-2.5 py-2 text-[12.5px] text-muted transition-colors duration-fast ease-brand",
                "hover:bg-[color-mix(in_oklab,var(--surface)_70%,transparent)]",
                active &&
                  "bg-linear-to-r from-[color-mix(in_oklab,var(--accent)_18%,transparent)] to-transparent text-foreground",
              )}
              data-nav
              href={item.href}
            >
              {active && (
                <motion.span
                  animate={{ opacity: 1, x: 0 }}
                  className="absolute top-[18%] left-0 h-[64%] w-0.5 rounded-r-[2px] bg-accent"
                  initial={{ opacity: 0, x: -5 }}
                  transition={{ duration: 0.2, ease: EASE_BRAND }}
                />
              )}
              <NavIcon size={17} />
              <span>{item.label}</span>
              <NavCounter counter={item.counter} counts={counts} />
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-col gap-2 border-separator border-t px-3 pt-2.5 pb-3.5">
        <button
          className="flex w-full items-center gap-2 rounded-[7px] border border-border bg-surface px-[9px] py-[7px] text-[11.5px] text-muted transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]"
          data-btn
          onClick={togglePalette}
          type="button"
        >
          <MagnifyingGlassIcon size={14} />
          <span>Command</span>
          <kbd className="ml-auto rounded border border-border bg-default px-[5px] py-px font-mono text-[10px] text-foreground">
            ⌘K
          </kbd>
        </button>

        <div className="flex items-center gap-1.5 text-[10.5px] text-muted">
          <span
            aria-hidden
            className="animate-bo-pulse"
            data-st={CONNECTION_MARKER[connection]}
          />
          <span>{CONNECTION_FOOTER[connection]}</span>
        </div>

        <div className="flex items-center gap-1.5 text-[10.5px] text-muted">
          <UserCircleIcon className="flex-none" size={13} />
          <span className="truncate">{operator.email}</span>
          <span
            className={cn(
              "ml-auto rounded bg-surface px-[5px] py-px text-[9.5px] font-bold uppercase tracking-[0.05em]",
              operator.role === "admin" ? "text-accent" : "text-muted",
            )}
          >
            {ROLE_LABELS[operator.role]}
          </span>
        </div>

        {operator.local && (
          <div className="flex items-start gap-1.5 rounded-[5px] border border-warning/45 bg-warning/12 px-2 py-1.5 text-[10px] text-warning leading-[1.45]">
            <WarningIcon className="mt-px flex-none" size={12} weight="fill" />
            <span>
              <span className="font-bold uppercase tracking-[0.05em]">
                Local dev
              </span>{" "}
              — nobody verified this identity. This is not production.
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
