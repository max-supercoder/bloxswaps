import { getSession } from "@cms/lib/auth/session";
import Link from "next/link";
import type { ReactNode } from "react";
import { SidebarLink } from "./_components/SidebarLink";

/// Mirrors the client mockup's shell: a fixed sidebar over the six content areas, with the signed
/// in editor pinned to the bottom. Only the sections that have been ported are navigable.
const SECTIONS = [
  { label: "Dashboard", href: null },
  { label: "Blog", href: "/posts" as const },
  { label: "Page Content", href: null },
  { label: "Categories", href: "/categories" as const },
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
  if (!session) return <NoAccess />;

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 flex w-58 flex-col border-border/70 border-r bg-black px-2 py-4 shadow-lg">
        <Link className="px-3 pb-4 font-bold text-sm" href="/posts">
          BloxSwaps CMS
        </Link>

        <nav className="flex flex-1 flex-col">
          {SECTIONS.map((section) => (
            <SidebarLink
              href={section.href}
              key={section.label}
              label={section.label}
            />
          ))}
        </nav>

        <div className="mt-auto flex items-center gap-2.5 border-border/70 border-t px-2 pt-3">
          <span className="flex size-8 items-center justify-center rounded-full bg-accent font-bold text-accent-foreground text-xs">
            {initials(session.name)}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold text-xs">
              {session.name}
            </span>
            <span className="text-[11px] text-muted">{session.role}</span>
          </span>
        </div>
      </aside>

      <main className="ml-58 px-6 py-6">{children}</main>
    </div>
  );
}

/**
 * Rendered rather than redirected to: Access is what signs people in, so there is nowhere to send
 * them. In practice this is a local dev server with no AUTH_DEV_EMAIL set — in front of Access,
 * an unauthenticated request never reaches the app at all.
 */
function NoAccess() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-2 px-6 py-24 text-center">
      <h1 className="font-semibold text-xl">No access</h1>
      <p className="text-foreground/60 text-sm">
        This request carried no verified identity. Reach the CMS through
        Cloudflare Access, or set AUTH_DEV_EMAIL when running it locally.
      </p>
    </main>
  );
}
