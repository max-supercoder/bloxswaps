"use client";

import { cn } from "@heroui/react";
import {
  ArticleIcon,
  FlagBannerIcon,
  GearIcon,
  GlobeIcon,
  HashIcon,
  SquaresFourIcon,
  TagIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Held here rather than passed in: the layout is a server component, and a React component is a
 * function, which cannot cross the boundary. The section names one and this side resolves it —
 * which is also what lets the icon change weight with the active state.
 */
const ICONS = {
  authors: UsersIcon,
  banners: FlagBannerIcon,
  blog: ArticleIcon,
  categories: TagIcon,
  dashboard: SquaresFourIcon,
  pages: GlobeIcon,
  settings: GearIcon,
  // Categories already took the tag glyph, and a hash is what a tag reads as anyway.
  tags: HashIcon,
} as const;

export type SectionIcon = keyof typeof ICONS;

/// A section that has not been ported yet renders disabled rather than as a dead link — the panel
/// this replaces shows all of them, and hiding them would misrepresent what the CMS covers. The
/// badge is what turns "greyed out for some reason" into a statement.
export function SidebarLink({
  collapsed,
  href,
  icon,
  label,
}: {
  /// Icon only. The label becomes the tooltip, which is the only thing naming the row.
  collapsed: boolean;
  href: Route | null;
  icon: SectionIcon;
  label: string;
}) {
  const pathname = usePathname();
  // Every path starts with "/", so the dashboard has to match exactly or it is the active row
  // on every screen. The rest are prefixes, so /posts stays lit inside the post editor.
  const isActive = Boolean(
    href && (href === "/" ? pathname === "/" : pathname.startsWith(href)),
  );
  const Icon = ICONS[icon];

  const className = cn(
    "group relative flex items-center gap-2.5 rounded-lg py-2 transition-colors",
    collapsed ? "justify-center px-0" : "pr-2.5 pl-3",
    isActive && "bg-surface/70",
    href && !isActive && "hover:bg-surface/40",
    !href && "cursor-default",
  );

  const content = (
    <>
      {/* The standard active-row marker. Inset rather than full height so it reads as a pointer
          into the row and not as a border on it. */}
      {isActive && (
        <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-accent" />
      )}

      <Icon
        className={cn(
          "shrink-0 transition-colors",
          isActive
            ? "text-accent"
            : href
              ? "text-foreground/45 group-hover:text-foreground/70"
              : "text-foreground/20",
        )}
        size={17}
        weight={isActive ? "fill" : "regular"}
      />

      {!collapsed && (
        <span
          className={cn(
            "truncate text-[13px]",
            isActive
              ? "font-semibold text-foreground"
              : href
                ? "font-medium text-foreground/70 group-hover:text-foreground"
                : "font-medium text-foreground/30",
          )}
        >
          {label}
        </span>
      )}

      {!href && !collapsed && (
        <span className="ms-auto rounded-full border border-border/60 px-1.5 py-px font-bold text-[9px] text-foreground/30 uppercase tracking-wider">
          Soon
        </span>
      )}
    </>
  );

  if (!href)
    return (
      <div className={className} title={collapsed ? label : undefined}>
        {content}
      </div>
    );

  return (
    <Link
      className={className}
      href={href}
      title={collapsed ? label : undefined}
    >
      {content}
    </Link>
  );
}
