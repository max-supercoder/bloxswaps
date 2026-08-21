"use client";

import { cn } from "@heroui/react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

/// A section that has not been ported yet renders as inert text rather than a dead link — the
/// mockup shows six, and hiding the other five would misrepresent what the CMS is meant to cover.
export function SidebarLink({
  href,
  label,
}: {
  href: Route | null;
  label: string;
}) {
  const pathname = usePathname();

  if (!href)
    return (
      <span
        className="cursor-not-allowed rounded-md px-2 py-1.5 text-sm text-white/25"
        title="Not built yet"
      >
        {label}
      </span>
    );

  const isActive = pathname.startsWith(href);

  return (
    <Link
      className={cn(
        "rounded-md px-2 py-1.5 text-sm transition-colors",
        isActive
          ? "bg-white/10 font-medium text-white"
          : "text-white/60 hover:bg-white/5 hover:text-white",
      )}
      href={href}
    >
      {label}
    </Link>
  );
}
