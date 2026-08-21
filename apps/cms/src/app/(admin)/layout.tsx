import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSession } from "../../lib/auth/session";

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
      <header className="flex items-center justify-between border-white/10 border-b px-6 py-3">
        <nav className="flex items-center gap-6">
          <span className="font-semibold text-sm">BloxSwaps CMS</span>
          <Link
            className="text-sm text-white/60 hover:text-white"
            href="/posts"
          >
            Posts
          </Link>
        </nav>
        <span className="text-white/50 text-xs">{session.name}</span>
      </header>

      {children}
    </div>
  );
}
