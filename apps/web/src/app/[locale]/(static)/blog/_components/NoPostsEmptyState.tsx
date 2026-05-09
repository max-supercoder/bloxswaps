import { Link } from "@web/src/i18n/navigation";
import type { ComponentProps } from "react";

interface NoPostsEmptyStateProps {
  message: string;
  backLabel: string;
  backHref: ComponentProps<typeof Link>["href"];
}

export default function NoPostsEmptyState({
  message,
  backLabel,
  backHref,
}: NoPostsEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 bg-blueGrey/5 rounded-xl border border-blueGrey/10">
      <p className="text-xl text-white/70 mb-4">{message}</p>
      <Link
        className="text-accent-hover hover:text-accent-hover transition-colors flex items-center"
        href={backHref}
      >
        <svg
          className="w-4 h-4 mr-2"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <title>Back to blog arrow</title>
          <path
            d="M10 19l-7-7m0 0l7-7m-7 7h18"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
          />
        </svg>
        {backLabel}
      </Link>
    </div>
  );
}
