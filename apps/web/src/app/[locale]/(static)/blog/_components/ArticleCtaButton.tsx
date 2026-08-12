"use client";

import type { Route } from "next";
import Link from "next/link";
import { event } from "nextjs-google-analytics";

interface ArticleCtaButtonProps {
  href: string;
  cmpid: string;
  isExternal: boolean;
  children: React.ReactNode;
}

export default function ArticleCtaButton({
  href,
  cmpid,
  isExternal,
  children,
}: ArticleCtaButtonProps) {
  return (
    <Link
      className="mt-3.5 inline-flex items-center justify-center rounded-lg bg-[#E33C3C] px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.98]"
      href={href as Route}
      onClick={() => event("cta_click", { cmpid, destination: href })}
      {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </Link>
  );
}
