import { AuthUser } from "@web/src/@types/auth";
import {
  getSession,
  getUserAppliedCode,
  getUserBalance,
  hasAuthCookie,
} from "@web/src/app/actions";
import Footer from "@web/src/components/layout/footer";
import Header from "@web/src/components/layout/header";
import Decimal from "decimal.js";
import React from "react";

// Main content layout with header and footer
export interface ContentLayoutProps {
  children: React.ReactNode;
}

export async function ContentLayout({ children }: ContentLayoutProps) {
  // Prepare initial auth state from server
  let user: AuthUser | undefined;
  let balance = 0;

  try {
    const cookiePresent = await hasAuthCookie();
    if (cookiePresent) {
      const session = await getSession();
      if (session?.user) {
        const [siteBalance, appliedCode] = await Promise.all([
          getUserBalance(),
          getUserAppliedCode().catch(() => null),
        ]);

        user = {
          ...session.user,
          appliedCode: appliedCode ?? null,
        };
        balance = new Decimal(siteBalance).toNumber();
      }
    }
  } catch (e) {
    // console.log(e);
    // Ignore session errors; render unauthenticated
  }
  return (
    <div className="bg-black/90 relative min-h-[calc(100dvh-4rem)] w-full">
      <div className="relative h-full w-full">
        <Header user={user} siteBalance={balance} />
        <main className="h-full w-full relative z-10 pt-16">{children}</main>
        <Footer isAuthenticated={Boolean(user)} />
      </div>
    </div>
  );
}
