import { SESSION_COOKIE_NAME } from "@bloxswaps/common";
import { routing } from "@web/src/i18n/routing";
import { type NextRequest, NextResponse } from "next/server";
import { hasLocale } from "next-intl";
import createMiddleware from "next-intl/middleware";

const intlMiddleware = createMiddleware(routing);

function basicAuth(request: NextRequest): NextResponse | null {
  const auth = request.headers.get("authorization");
  if (auth) {
    const [scheme, encoded] = auth.split(" ");
    if (scheme === "Basic" && encoded) {
      const [, password] = atob(encoded).split(":");
      if (password === process.env.REVALIDATE_SECRET) return null;
    }
  }
  return new NextResponse("Unauthorized", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Translate Blog"' },
  });
}

export function proxy(request: NextRequest) {
  // Protect /translate-blog with Basic Auth
  const rawPath = request.nextUrl.pathname.replace(
    new RegExp(`^/(${routing.locales.join("|")})/`),
    "/",
  );
  if (rawPath === "/translate-blog" || rawPath.startsWith("/translate-blog/")) {
    const denied = basicAuth(request);
    if (denied) return denied;
  }

  const hasSessionCookie = request.cookies.has(SESSION_COOKIE_NAME);
  const hasNextRouterPrefetchHeader = request.headers.has(
    "next-router-prefetch",
  );
  const hasSegmentPrefetchHeader = request.headers.has(
    "next-router-segment-prefetch",
  );
  const purposeHeader = request.headers.get("purpose");
  const acceptHeader = request.headers.get("accept") ?? "";

  const isPrefetch =
    hasNextRouterPrefetchHeader ||
    hasSegmentPrefetchHeader ||
    purposeHeader?.toLowerCase() === "prefetch";
  const isRsc = request.headers.has("rsc");
  const isDocumentNavigation =
    acceptHeader.includes("text/html") && !isPrefetch && !isRsc;

  const pathname = request.nextUrl.pathname;

  const pathParts = pathname.split("/").filter(Boolean);
  const firstPart = pathParts[0];

  const locale =
    firstPart && hasLocale(routing.locales, firstPart) ? firstPart : "en";

  const pathWithoutLocale =
    firstPart && hasLocale(routing.locales, firstPart)
      ? `/${pathParts.slice(1).join("/") || ""}`
      : `/${pathParts.join("/") || ""}`;

  if (hasSessionCookie && pathWithoutLocale === "/") {
    const tradeUrl = new URL(
      `${locale === "en" ? "" : `/${locale}`}/trade-mm2`,
      request.url,
    );
    return NextResponse.redirect(tradeUrl, { status: 301 });
  }

  const response = intlMiddleware(request);

  if (!response) {
    return response;
  }

  if (response.status === 307 && isDocumentNavigation) {
    const location = response.headers.get("location");

    if (!location) return response;

    const newRes = NextResponse.redirect(location, { status: 301 });

    response.headers.forEach((value, key) => {
      if (key.toLowerCase() === "location") return;
      newRes.headers.set(key, value);
    });

    for (const cookie of response.cookies.getAll()) {
      newRes.cookies.set(cookie);
    }

    return newRes;
  }

  return response;
}

export const config = {
  matcher: [
    {
      source:
        "/((?!api|_next/.*|favicon.ico|sitemap-index\\.xml|sitemap\\.xml|sitemap/.*|robots\\.txt|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff2?|ttf|otf|mp4|webm)).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
        { type: "header", key: "next-router-segment-prefetch" },
      ],
    },
    {
      source:
        "/((?!api|_next/.*|favicon.ico|sitemap-index\\.xml|sitemap\\.xml|sitemap/.*|robots\\.txt|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff2?|ttf|otf|mp4|webm)).*)",
      has: [{ type: "header", key: "next-router-prefetch" }],
    },
    {
      source:
        "/((?!api|_next/.*|favicon.ico|sitemap-index\\.xml|sitemap\\.xml|sitemap/.*|robots\\.txt|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff2?|ttf|otf|mp4|webm)).*)",
      has: [{ type: "header", key: "purpose", value: "prefetch" }],
    },
    {
      source:
        "/((?!api|_next/.*|favicon.ico|sitemap-index\\.xml|sitemap\\.xml|sitemap/.*|robots\\.txt|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff2?|ttf|otf|mp4|webm)).*)",
      has: [{ type: "header", key: "next-router-segment-prefetch" }],
    },
  ],
};
