import { cn } from "@heroui/theme";
import { env } from "@web/env.mjs";
import "@web/src/styles/globals.css";
import { Metadata } from "next";
import { Rubik } from "next/font/google";
import { cookies } from "next/headers";
import LayoutClient from "./layoutClient";
// Define Rubik font at the module scope for optimal loading
const rubik = Rubik({
  subsets: ["latin"],
  variable: "--font-rubik",
  display: "swap",
  preload: true,
});

// Root metadata configuration
export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_SITE_DOMAIN ?? "http://localhost:3000"),
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico", type: "image/x-icon" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  other: {
    "msapplication-TileColor": "#000000",
  },
};

/**
 * Root Layout Component
 *
 * This layout provides the essential HTML structure, global fonts, and base styling.
 * It serves as the foundation for all pages, including locale-specific layouts.
 *
 * Key responsibilities:
 * - HTML document structure
 * - Global font loading
 * - Base CSS variables
 * - Essential meta tags
 */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "en";

  return (
    <html
      suppressHydrationWarning
      className={cn(rubik.variable, "font-sans", "subpixel-antialiased", "dark")}
      dir="ltr"
      lang={locale}
    >
      <head>
        <meta content="#000000" name="theme-color" />
      </head>
      <body className="min-h-screen bg-black/90" dir="ltr">
        <LayoutClient>{children}</LayoutClient>
      </body>
    </html>
  );
}
