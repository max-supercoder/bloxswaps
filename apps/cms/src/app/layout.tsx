import type { Metadata } from "next";
import { Rubik } from "next/font/google";
import type { ReactNode } from "react";
import "../styles/globals.css";

// The same face `apps/web` uses, so the ported admin looks like the one it replaces.
const rubik = Rubik({ subsets: ["latin"], variable: "--font-rubik" });

export const metadata: Metadata = {
  title: "BloxSwaps CMS",
};

// English-only and LTR, like the admin panel it replaces. The content it edits is translated into
// 21 locales; the tool that edits it is not.
//
// `data-theme` is what HeroUI v3 reads — the `dark` class alone leaves its components on the light
// palette while Tailwind's dark utilities apply, which looks like a broken theme rather than one.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      className={`dark ${rubik.variable}`}
      data-theme="dark"
      dir="ltr"
      lang="en"
    >
      <body className="min-h-dvh bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
