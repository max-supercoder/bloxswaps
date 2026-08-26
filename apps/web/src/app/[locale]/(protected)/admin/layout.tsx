import { getCurrentUser } from "@web/src/app/actions";
import { AuthBootstrap } from "@web/src/components/auth/AuthBootstrap";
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
  const user = await getCurrentUser();

  if (!user?.roles?.length) {
    notFound();
  }

  return (
    <>
      <AuthBootstrap user={user} />
      <AdminLayoutClient>{children}</AdminLayoutClient>
    </>
  );
}
