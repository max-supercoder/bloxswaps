import { env } from "@cms/env";
import { getSession } from "@cms/lib/auth/session";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AccountMenu } from "./_components/AccountMenu";
import { BrandMark } from "./_components/BrandMark";
import { type SectionIcon, SidebarLink } from "./_components/SidebarLink";

interface Section {
  /// Null puts the item above the first heading, where an overview belongs.
  group: string | null;
  label: string;
  href: Route | null;
  /// A name, not a component — see SidebarLink. Functions cannot cross the server boundary.
  icon: SectionIcon;
}

/// Mirrors the client mockup's shell: a fixed sidebar over the six content areas, with the signed
/// in editor pinned to the bottom. Only the sections that have been ported are navigable.
const SECTIONS: Section[] = [
  { group: null, label: "Dashboard", href: null, icon: "dashboard" },
  { group: "Content", label: "Blog", href: "/posts", icon: "blog" },
  { group: "Content", label: "Page Content", href: "/pages", icon: "pages" },
  { group: "Content", label: "Categories", href: null, icon: "categories" },
  { group: "Content", label: "Page Content", href: null, icon: "pages" },
  { group: "Content", label: "Authors", href: null, icon: "authors" },
  { group: "System", label: "Settings", href: null, icon: "settings" },
];

const GROUPS = [...new Set(SECTIONS.map((section) => section.group))];

/// Read once at module scope: `NODE_ENV` is fixed for the life of the process, and it decides both
/// whether the shell says "Local" and whether there is an Access session to sign out of.
const isProduction = process.env.NODE_ENV === "production";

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
      <aside className="fixed inset-y-0 left-0 flex w-60 flex-col border-border/60 border-r bg-overlay px-3 py-4">
        <div className="mb-4 flex items-center gap-2.5 border-border/50 border-b px-2 pb-4">
          <Link className="flex min-w-0 items-center gap-2.5" href="/posts">
            <BrandMark className="size-7 shrink-0 text-accent" />
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate font-bold text-[15px] text-foreground">
                BloxSwaps
              </span>
              <span className="font-bold text-[9px] text-foreground/35 uppercase tracking-[0.14em]">
                Content
              </span>
            </span>
          </Link>

          {/* Which copy of the CMS this is. Absent in production, where the answer is "the real
              one" and a badge saying so would be noise on every screen. */}
          {!isProduction && (
            <span className="ms-auto shrink-0 rounded-full border border-warning/30 bg-warning/10 px-1.5 py-0.5 font-bold text-[9px] text-warning uppercase tracking-wider">
              Local
            </span>
          )}
        </div>

        <nav className="flex flex-1 flex-col gap-0.5">
          {GROUPS.map((group) => (
            <div className="flex flex-col gap-0.5" key={group ?? "overview"}>
              {group && (
                <span className="mt-4 mb-1 px-3 font-bold text-[10px] text-foreground/30 uppercase tracking-[0.12em]">
                  {group}
                </span>
              )}
              {SECTIONS.filter((section) => section.group === group).map(
                (section) => (
                  <SidebarLink
                    href={section.href}
                    icon={section.icon}
                    key={section.label}
                    label={section.label}
                  />
                ),
              )}
            </div>
          ))}
        </nav>

        <div className="mt-auto border-border/50 border-t pt-2">
          <AccountMenu
            canSignOut={Boolean(isProduction && env.AUTH_JWKS_URL)}
            session={session}
          />
        </div>
      </aside>

      {/* Capped, because a table stretched across an ultrawide is a row an editor has to track
          with their eyes from one side of the desk to the other. */}
      <main className="ml-60 px-8 py-7">
        <div className="mx-auto max-w-400">{children}</div>
      </main>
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
