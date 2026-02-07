import Footer from "@web/src/components/layout/footer";
import Header from "@web/src/components/layout/header";
import type React from "react";

// Main content layout with header and footer
export interface ContentLayoutProps {
  children: React.ReactNode;
}

export async function ContentLayout({ children }: ContentLayoutProps) {
  return (
    <div className="bg-black/90 min-h-dvh w-full flow-root">
      <Header />
      <div className="h-full w-full overflow-y-visible">
        <main className="h-full w-full relative z-10 *:pt-18.5! ">{children}</main>
        <Footer />
      </div>
    </div>
  );
}
