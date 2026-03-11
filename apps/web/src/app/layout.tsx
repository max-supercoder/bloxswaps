import { env } from "@web/env.mjs";
import "@web/src/styles/globals.css";
import type { Metadata } from "next";

// Root metadata configuration
export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_SITE_DOMAIN ?? "http://localhost:3000"),
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico", type: "image/x-icon" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  other: {
    "msapplication-TileColor": "#000000",
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return <>{children}</>;
}
