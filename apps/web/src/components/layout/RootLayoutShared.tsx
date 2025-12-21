import type { AuthUser } from "@web/src/@types/auth";
import Footer from "@web/src/components/layout/footer";
import Header from "@web/src/components/layout/header";
import React from "react";

// Main content layout with header and footer
export interface ContentLayoutProps {
  children: React.ReactNode;
  user?: AuthUser;
  siteBalance: number;
}

export function ContentLayout({ children, user, siteBalance }: ContentLayoutProps) {
  return (
    <div className="bg-black/90 relative min-h-[calc(100dvh-4rem)] w-full">
      <div className="relative h-full w-full">
        <Header user={user} siteBalance={siteBalance} />
        <main className="h-full w-full relative z-10 pt-16">{children}</main>
        <Footer isAuthenticated={Boolean(user)} />
      </div>
    </div>
  );
}
