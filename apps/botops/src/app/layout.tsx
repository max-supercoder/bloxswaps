import { cn } from "@heroui/react";
import "@botops/src/app/globals.css";
import type { Metadata, Viewport } from "next";
import { Rubik } from "next/font/google";
import type { ReactNode } from "react";
import Providers from "./providers";

// Module scope so next/font can inline and preload the face.
const rubik = Rubik({
  subsets: ["latin"],
  variable: "--font-rubik",
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  title: "Bot Ops",
  description: "Bloxswaps bot fleet operations console",
  // Named here so an installed console shows "Bot Ops", not the URL
  applicationName: "Bot Ops",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Bot Ops",
  },
  robots: {
    index: false,
    follow: false,
  },
};

// Matches --background, so the browser and OS chrome do not frame a dark console in white
export const viewport: Viewport = {
  themeColor: "#06080D",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      className={cn(
        rubik.variable,
        "font-sans",
        "subpixel-antialiased",
        "dark",
      )}
      data-theme="dark"
      lang="en"
    >
      <body className="min-h-screen bg-background text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
