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
  try {
    const session = await getSession();

    if (!session.user || !session.user.roles.length) {
      notFound();
    }
  } catch (_error) {
    notFound();
  }

  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
