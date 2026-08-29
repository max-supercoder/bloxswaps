import { env } from "@cms/env";
import { getSession } from "@cms/lib/auth/session";
import type { ReactNode } from "react";
import { AdminShell, type Section } from "./_components/AdminShell";

/// Mirrors the client mockup's shell: a fixed sidebar over the six content areas, with the signed
/// in editor pinned to the bottom.
const SECTIONS: Section[] = [
  { group: null, label: "Dashboard", href: null, icon: "dashboard" },
  { group: "Content", label: "Blog", href: "/posts", icon: "blog" },
  { group: "Content", label: "Page Content", href: null, icon: "pages" },
  {
    group: "Content",
    label: "Categories",
    href: "/categories",
    icon: "categories",
  },
  { group: "Content", label: "Authors", href: null, icon: "authors" },
  { group: "System", label: "Settings", href: null, icon: "settings" },
];

/// Read once at module scope: `NODE_ENV` is fixed for the life of the process, and it decides
/// whether the shell says "Local".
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
    <AdminShell
      canSignOut={Boolean(isProduction && env.AUTH_JWKS_URL)}
      isProduction={isProduction}
      sections={SECTIONS}
      session={session}
    >
      {children}
    </AdminShell>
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
