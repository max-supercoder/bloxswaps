"use client";

import type { Route } from "next";
import Link from "next/link";
import { event } from "nextjs-google-analytics";
import type { ReactNode } from "react";
import { useEffect, useRef } from "react";

interface ArticleCtaButtonProps {
  href: string;
  cmpid: string;
  isExternal: boolean;
  children: ReactNode;
}

const viewKey = (cmpid: string) => `cta-view:${cmpid}`;

// Storage throws outright in Safari private mode and sandboxed iframes
const hasViewed = (cmpid: string) => {
  try {
    return window.localStorage.getItem(viewKey(cmpid)) !== null;
  } catch {
    return false;
  }
};

const markViewed = (cmpid: string) => {
  try {
    window.localStorage.setItem(viewKey(cmpid), "1");
  } catch {}
};

export default function ArticleCtaButton({
  href,
  cmpid,
  isExternal,
  children,
}: ArticleCtaButtonProps) {
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const button = ref.current;
    if (!button || hasViewed(cmpid)) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry || entry.intersectionRatio < 0.5) return;
        // GA is mounted with strategy="lazyOnload" and event() drops silently
        // until gtag exists — don't burn the once-per-user flag on a lost event
        if (!("gtag" in window)) return;

        // One view per user per campaign, across refreshes and future visits
        observer.disconnect();
        markViewed(cmpid);
        event("cta_view", { cmpid, cta_views: 1 });
      },
      { threshold: 0.5 },
    );

    observer.observe(button);

    return () => observer.disconnect();
  }, [cmpid]);

  return (
    <Link
      ref={ref}
      className="mt-3.5 inline-flex items-center justify-center rounded-lg bg-[#E33C3C] px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.98]"
      href={href as Route}
      onClick={() =>
        event("cta_click", { cmpid, destination: href, cta_clicks: 1 })
      }
      {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </Link>
  );
}
