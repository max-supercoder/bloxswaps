"use client";

import { cn } from "@heroui/react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

/// A section that has not been ported yet renders disabled rather than as a dead link — the panel
/// this replaces shows all of them, and hiding them would misrepresent what the CMS covers.
export function SidebarLink({
  href,
  label,
}: {
  href: Route | null;
  label: string;
}) {
  const pathname = usePathname();
  const isActive = Boolean(href && pathname.startsWith(href));

  const content = (
    <>
      {isActive && (
        <span className="absolute top-[10%] left-0 h-[80%] w-1 rounded-r bg-accent" />
      )}
      <span
        className={cn(
          "text-sm",
          isActive ? "font-semibold text-foreground" : "text-foreground/80",
        )}
      >
        {label}
      </span>
    </>
  );

  const className = cn(
    "relative my-1 flex items-center overflow-hidden whitespace-nowrap rounded-md p-3",
    isActive && "bg-linear-to-r from-accent/20 to-accent/5 shadow-sm",
    !href && "cursor-not-allowed opacity-50",
    href && !isActive && "cursor-pointer hover:bg-overlay",
  );

  if (!href) return <div className={className}>{content}</div>;

  return (
    <Link className={className} href={href}>
      {content}
    </Link>
  );
}
