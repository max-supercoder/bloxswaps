"use client";

import type { CmsSession } from "@cms/lib/auth/session";
import { cn } from "@heroui/react";
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { AccountMenu } from "./AccountMenu";
import { BrandMark } from "./BrandMark";
import { type SectionIcon, SidebarLink } from "./SidebarLink";

export interface Section {
  /// Null puts the item above the first heading, where an overview belongs.
  group: string | null;
  label: string;
  href: Route | null;
  /// A name, not a component — see SidebarLink. Functions cannot cross the server boundary.
  icon: SectionIcon;
}

/// Remembered per browser, so an editor who works collapsed is not handed the wide sidebar on
/// every navigation.
const STORAGE_KEY = "cms.sidebar.collapsed";

/**
 * The chrome around every admin screen. A client component because the sidebar collapses, and
 * `children` arrives already rendered from the server layout rather than being imported here.
 */
export function AdminShell({
  canSignOut,
  children,
  isProduction,
  sections,
  session,
}: {
  /// Only true where an access proxy is actually in front of the app.
  canSignOut: boolean;
  children: ReactNode;
  /// Decides whether the shell says "Local". Read on the server, where NODE_ENV means something.
  isProduction: boolean;
  sections: Section[];
  session: CmsSession;
}) {
  const [collapsed, setCollapsed] = useState(false);

  // Read after mount rather than during render: the server has no localStorage, so seeding state
  // from it would send one width and hydrate another.
  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      // A browser with storage blocked still gets a working sidebar, just a forgetful one.
    }
  }, []);

  const toggle = () => {
    setCollapsed((wasCollapsed) => {
      const next = !wasCollapsed;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {}

      return next;
    });
  };

  const groups = [...new Set(sections.map((section) => section.group))];

  return (
    <div className="min-h-dvh">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-20 flex flex-col border-border/60 border-r bg-overlay py-4 transition-[width] duration-200 ease-out",
          collapsed ? "w-16 px-2" : "w-60 px-3",
        )}
      >
        <div
          className={cn(
            "mb-4 flex items-center gap-2.5 border-border/50 border-b pb-4",
            collapsed ? "justify-center px-0" : "px-2",
          )}
        >
          <Link
            className="flex min-w-0 items-center gap-2.5"
            href={"/" as Route}
          >
            <BrandMark className="size-7 shrink-0 text-accent" />
            {!collapsed && (
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="truncate font-bold text-[15px] text-foreground">
                  BloxSwaps
                </span>
                <span className="font-bold text-[9px] text-foreground/35 uppercase tracking-[0.14em]">
                  CMS
                </span>
              </span>
            )}
          </Link>

          {/* Which copy of the CMS this is. Absent in production, where the answer is "the real
              one" and a badge saying so would be noise on every screen. */}
          {!isProduction && !collapsed && (
            <span className="ms-auto shrink-0 rounded-full border border-warning/30 bg-warning/10 px-1.5 py-0.5 font-bold text-[9px] text-warning uppercase tracking-wider">
              Local
            </span>
          )}
        </div>

        <nav className="flex flex-1 flex-col gap-0.5">
          {groups.map((group) => (
            <div className="flex flex-col gap-0.5" key={group ?? "overview"}>
              {/* The heading is the one thing with no collapsed form: an icon rail groups by
                  spacing instead, and a truncated word would read as a broken label. */}
              {group && !collapsed && (
                <span className="mt-4 mb-1 px-3 font-bold text-[10px] text-foreground/30 uppercase tracking-[0.12em]">
                  {group}
                </span>
              )}
              {group && collapsed && (
                <span className="mt-3 mb-1 h-px bg-border/40" />
              )}
              {sections
                .filter((section) => section.group === group)
                .map((section) => (
                  <SidebarLink
                    collapsed={collapsed}
                    href={section.href}
                    icon={section.icon}
                    key={section.label}
                    label={section.label}
                  />
                ))}
            </div>
          ))}
        </nav>

        <div className="mt-auto border-border/50 border-t pt-2">
          <AccountMenu
            canSignOut={canSignOut}
            collapsed={collapsed}
            session={session}
          />
        </div>

        {/* Sits on the border rather than inside the rail: at 64px wide there is no room for a
            control that is not a section, and on the edge it reads as belonging to neither side. */}
        <button
          aria-label={collapsed ? "Expand the sidebar" : "Collapse the sidebar"}
          className="-right-3 -translate-y-1/2 absolute top-1/2 flex size-6 items-center justify-center rounded-full border border-border/60 bg-overlay text-foreground/50 transition-colors hover:border-accent/50 hover:text-foreground"
          onClick={toggle}
          type="button"
        >
          {collapsed ? (
            <CaretRightIcon size={12} weight="bold" />
          ) : (
            <CaretLeftIcon size={12} weight="bold" />
          )}
        </button>
      </aside>

      <main
        className={cn(
          "px-8 py-7 transition-[margin] duration-200 ease-out",
          collapsed ? "ml-16" : "ml-60",
        )}
      >
        {children}
      </main>
    </div>
  );
}
