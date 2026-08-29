"use client";

import type { CmsSession } from "@cms/lib/auth/session";
import { cn, Popover } from "@heroui/react";
import { CaretUpDownIcon } from "@phosphor-icons/react";

const ROLE_STYLES = {
  ADMIN: "border-accent/30 bg-accent/10 text-accent",
  EDITOR: "border-border/60 bg-surface text-foreground/60",
} as const;

const initials = (name: CmsSession["name"]) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

/**
 * Who the CMS thinks you are. The load balancer owns the session and expires it on its own, so
 * there is nothing to sign into or out of here — this reports the identity it hands over.
 */
export function AccountMenu({
  collapsed,
  session,
}: {
  /// Avatar only — the name and email have nowhere to go in a 64px rail.
  collapsed: boolean;
  session: CmsSession;
}) {
  return (
    <Popover>
      <Popover.Trigger>
        <button
          className={cn(
            "flex w-full items-center rounded-lg py-2 transition-colors hover:bg-surface/60",
            collapsed ? "justify-center px-0" : "gap-2.5 px-2 text-left",
          )}
          title={collapsed ? session.name : undefined}
          type="button"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-tertiary font-bold text-[11px] text-foreground/80">
            {initials(session.name)}
          </span>
          {!collapsed && (
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate font-semibold text-foreground text-xs">
                {session.name}
              </span>
              <span className="truncate text-[11px] text-foreground/40">
                {session.email}
              </span>
            </span>
          )}
          {!collapsed && (
            <CaretUpDownIcon
              className="shrink-0 text-foreground/30"
              size={13}
              weight="bold"
            />
          )}
        </button>
      </Popover.Trigger>

      <Popover.Content placement="top start">
        <Popover.Dialog className="w-64 border border-border/60 bg-overlay p-0">
          <div className="flex items-center gap-2.5 border-border/50 border-b px-4 py-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-tertiary font-bold text-foreground/80 text-xs">
              {initials(session.name)}
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate font-semibold text-foreground text-sm">
                {session.name}
              </span>
              <span className="truncate text-[11px] text-foreground/45">
                {session.email}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="font-bold text-[10px] text-foreground/35 uppercase tracking-wider">
              Role
            </span>
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 font-bold text-[10px] uppercase tracking-wider",
                ROLE_STYLES[session.role],
              )}
            >
              {session.role}
            </span>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
