import { getSession } from "@web/src/app/actions";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AdminLayoutClient from "./_components/layout/AdminLayoutClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "BloxSwaps Admin Panel",
  description: "BloxSwaps Admin Panel",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // `notFound()` throws, so it must sit outside the try — inside, its own control-flow error is
  // caught by the catch below and reported as a session failure, which is exactly the wrong
  // trail to follow when debugging.
  let session: Awaited<ReturnType<typeof getSession>> | null = null;

  try {
    session = await getSession();
  } catch (error) {
    // Every admin page re-runs this (`force-dynamic`), so an API blip, a restart or a dropped
    // cookie all render as a bare "Page Not Found" with nothing in the log to say which.
    console.error(
      "[admin] session lookup failed, rendering 404:",
      error instanceof Error ? error.message : error,
    );
  }

  if (!session?.user?.roles.length) {
    console.error(
      `[admin] 404 — ${session ? `session for ${session.user?.id ?? "no user"} has no roles` : "no session"}`,
    );
    notFound();
  }

  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
