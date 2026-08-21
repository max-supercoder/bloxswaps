import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSession } from "../../lib/auth/session";
import { SidebarLink } from "./_components/SidebarLink";

/// Mirrors the client mockup's shell: a fixed sidebar over the six content areas, with the signed
/// in editor pinned to the bottom. Only the sections that have been ported are navigable.
const SECTIONS = [
  { label: "Dashboard", href: null },
  { label: "Blog", href: "/posts" as const },
  { label: "Page Content", href: null },
  { label: "Categories", href: null },
  { label: "Authors", href: null },
  { label: "Settings", href: null },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

/// Everything under this layout requires a content account. The public `/content/*` reads live
/// outside it, so the gate is here rather than in middleware.
export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/signed-out");

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 flex w-58 flex-col border-white/10 border-r px-3 py-4">
        <Link className="px-2 pb-5 font-semibold text-sm" href="/posts">
          BloxSwaps CMS
        </Link>

        <nav className="flex flex-col gap-0.5">
          {SECTIONS.map((section) => (
            <SidebarLink
              href={section.href}
              key={section.label}
              label={section.label}
            />
          ))}
        </nav>

        <div className="mt-auto flex items-center gap-2.5 border-white/10 border-t pt-3">
          <span className="flex size-8 items-center justify-center rounded-full bg-accent font-bold text-accent-foreground text-xs">
            {initials(session.name)}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold text-xs">
              {session.name}
            </span>
            <span className="text-[11px] text-white/40">{session.role}</span>
          </span>
        </div>
      </aside>

      <main className="ml-58 px-8 py-7">{children}</main>
    </div>
  );
}
