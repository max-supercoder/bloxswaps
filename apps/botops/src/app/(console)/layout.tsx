import { AppShell } from "@botops/src/components/layout/app-shell";
import { ConnectionBanner } from "@botops/src/components/layout/connection-banner";
import { DegradedBanner } from "@botops/src/components/layout/degraded-banner";
import { Header } from "@botops/src/components/layout/header";
import { NoAccess } from "@botops/src/components/layout/no-access";
import { ScreenTransition } from "@botops/src/components/layout/screen-transition";
import { Sidebar } from "@botops/src/components/layout/sidebar";
import { OverlayHost } from "@botops/src/components/overlays/overlay-host";
import { verifyAccess } from "@botops/src/server/access";
import { headers } from "next/headers";
import type { ReactNode } from "react";

export default async function ConsoleLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Gated on the server so an operator with no role never sees a frame of the console
  const operator = await verifyAccess(await headers());

  if (operator.role === "none") return <NoAccess email={operator.email} />;

  return (
    <AppShell>
      <Sidebar operator={operator} />
      <main className="flex min-w-0 flex-1 flex-col">
        <Header />
        <div className="min-w-0 flex-1 px-[18px] pt-4 pb-10">
          <DegradedBanner />
          <ConnectionBanner />
          <ScreenTransition>{children}</ScreenTransition>
        </div>
      </main>
      <OverlayHost />
    </AppShell>
  );
}
