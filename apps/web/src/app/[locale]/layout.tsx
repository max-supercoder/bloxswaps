import "@web/src/styles/globals.css";
import { cn } from "@heroui/react";
import ENGLISH_ONLY_ROUTES from "@web/data/englishOnlyRoutes";
import { env } from "@web/env.mts";
import Providers from "@web/src/app/[locale]/providers";
import ThemeApplier from "@web/src/components/design/ThemeApplier";
import { ContentLayout } from "@web/src/components/layout/ContentLayout";
import ErrorDisplay from "@web/src/components/ui/common/ErrorDisplay";
import { routing } from "@web/src/i18n/routing";
import type { Metadata } from "next";
import { Rubik } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";

// Define Rubik font at the module scope for optimal loading
const rubik = Rubik({
  subsets: ["latin", "arabic"],
  variable: "--font-rubik",
  display: "swap",
  preload: true,
});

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

// Precompute the static params to improve loading time
export function generateStaticParams() {
  return routing.locales.map((locale: Locale) => ({ locale }));
}

// there's not gonna be any other params other than the locales we provide
export const dynamicParams = false;

// This is used to verify if the locale is supported

// Check if the current path is in the English-only list
async function isEnglishOnlyRoute(
  params: LayoutProps<"/[locale]">["params"],
): Promise<boolean> {
  try {
    const resolvedParams = await params;
    // Get the current pathname from params if available
    let pathname = "";

    // Check if there are segments in params that might indicate the current route
    const segments = Object.keys(resolvedParams).filter(
      (key) => key !== "locale",
    );
    if (segments.length > 0) {
      pathname = `/${segments[0]}`;
    }

    // Check if any of the English-only routes match the current pathname
    for (const route of ENGLISH_ONLY_ROUTES) {
      if (pathname.startsWith(route)) {
        return true;
      }
    }

    // For routes like /admin, /login, etc. check if they are directly in the params
    for (const route of ENGLISH_ONLY_ROUTES) {
      const routeName = route.slice(1); // Remove leading slash
      if (params[routeName] !== undefined) {
        return true;
      }
    }

    return false;
  } catch (e) {
    console.error("Error determining if route is English-only:", e);
    return false;
  }
}

export default async function Layout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  const dir = locale === "ar" ? "rtl" : "ltr";

  if (!hasLocale(routing.locales, locale)) notFound();

  // Set the locale for requests - using next-intl 4.0.2
  setRequestLocale(locale);

  const isEnglishOnly = await isEnglishOnlyRoute(params);
  const effectiveLocale = locale !== "en" && isEnglishOnly ? "en" : locale;
  const messages = await getMessages({ locale: effectiveLocale });

  try {
    return (
      <html
        className={cn(
          rubik.variable,
          "font-sans",
          "subpixel-antialiased",
          "dark",
          "scroll-smooth",
          "overflow-x-hidden",
        )}
        data-scroll-behavior="smooth"
        data-theme="dark"
        dir={dir}
        lang={locale}
      >
        <body
          className="min-h-screen overflow-x-hidden bg-background text-foreground"
          dir={dir}
        >
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-200 focus:px-4 focus:py-2 focus:bg-accent focus:text-white focus:rounded-lg focus:text-sm focus:font-semibold"
          >
            Skip to content
          </a>
          <ThemeApplier />
          <Providers
            locale={
              isEnglishOnly && locale !== "en"
                ? ("en" as Locale)
                : (locale as Locale)
            }
            messages={messages}
          >
            <ContentLayout>{children}</ContentLayout>
            <div className="absolute inset-0 h-screen w-full pointer-events-none overflow-auto scrollbar-none">
              <div className="absolute inset-0 h-fit w-fit" id="portal-root" />
            </div>
          </Providers>
        </body>
      </html>
    );
  } catch (e) {
    // Note: In this error boundary, we can't use translations since the error might be in the translation system itself
    return (
      <ErrorDisplay
        message={e?.toString() ?? "Unknown error"}
        returnLink="/"
        returnText="Return to Home"
        showDetails={false}
        title="Error"
      />
    );
  }
}
